import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { ForbiddenError, UnauthorizedError } from '../../common/errors';
import { table } from '../../database/pool';
import { withTransaction } from '../../database/transaction';
import { verifyPassword, type LoginMeta } from '../auth/auth.service';

type PlatformAdminRow = {
  id: string;
  email: string;
  display_name: string;
  password_hash: string | null;
  status: string;
  platform_role: string;
};

type PlatformAccountRow = Omit<PlatformAdminRow, 'platform_role'> & {
  platform_role: string | null;
};

function toPlatformUser(admin: PlatformAdminRow) {
  return {
    id: admin.id,
    email: admin.email,
    displayName: admin.display_name,
    role: 'platform_admin',
    platformRole: admin.platform_role,
    tenantId: '',
    tenantName: 'Omzetly Platform',
  };
}

/**
 * Verifikasi access token Supabase ke endpoint resmi Supabase. Dipakai untuk
 * memastikan sesi OTP/Google yang dikirim browser benar-benar hasil verifikasi
 * Supabase sebelum backend menerbitkan token admin platform.
 */
async function verifySupabaseAccessToken(
  accessToken: string,
): Promise<{ email: string } | null> {
  const supabaseUrl = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !anonKey) return null;

  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${accessToken}`, apikey: anonKey },
    signal: AbortSignal.timeout(5_000),
  }).catch(() => null);
  if (!response?.ok) return null;

  const data = (await response.json().catch(() => null)) as { email?: string } | null;
  if (!data?.email) return null;
  return { email: data.email.toLowerCase() };
}

type PlatformIdentity = {
  userId: string;
  email: string;
  displayName: string;
  platformRole: string;
};

type TokenPair = {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
};

function issuePlatformTokens(identity: PlatformIdentity): TokenPair {
  const accessToken = jwt.sign(
    {
      sub: identity.userId,
      role: 'platform_admin',
      type: 'access',
      scope: 'platform',
      platformRole: identity.platformRole,
      email: identity.email,
      name: identity.displayName,
    },
    env.JWT_ACCESS_SECRET,
    {
      algorithm: 'HS256',
      issuer: 'omzetly',
      audience: 'omzetly-api',
      expiresIn: env.JWT_PLATFORM_ACCESS_TTL as jwt.SignOptions['expiresIn'],
      jwtid: randomUUID(),
    },
  );

  const refreshToken = jwt.sign(
    { sub: identity.userId, type: 'refresh', scope: 'platform' },
    env.JWT_REFRESH_SECRET,
    {
      algorithm: 'HS256',
      issuer: 'omzetly',
      audience: 'omzetly-api',
      expiresIn: env.JWT_PLATFORM_REFRESH_TTL as jwt.SignOptions['expiresIn'],
      jwtid: randomUUID(),
    },
  );

  return { accessToken, refreshToken, expiresIn: env.JWT_PLATFORM_ACCESS_TTL };
}

/**
 * Memvalidasi email + password admin tanpa menerbitkan token.
 *
 * Dipakai langkah pertama login console admin: kredensial harus benar sebelum
 * kode OTP dikirim. Token baru diterbitkan setelah OTP/Google terverifikasi
 * (lihat `platformSupabaseLogin`).
 */
export async function platformCheckCredentials(input: { email: string; password: string }) {
  return withTransaction(async (client) => {
    const result = await client.query<PlatformAccountRow>(
      `SELECT u.id, u.email, u.display_name, u.password_hash, u.status, pa.role AS platform_role
       FROM ${table('users')} u
       LEFT JOIN ${table('platform_admins')} pa ON pa.user_id = u.id
       WHERE lower(u.email) = lower($1)
       LIMIT 1`,
      [input.email],
    );
    const account = result.rows[0];
    if (!account) {
      throw new UnauthorizedError('Email atau password salah.');
    }
    if (account.status !== 'active') {
      throw new ForbiddenError('Akun admin ini sedang tidak aktif. Hubungi superadmin Omzetly.');
    }
    if (!account.platform_role) {
      throw new ForbiddenError(
        'Akun ini tidak terdaftar sebagai admin platform Omzetly. Gunakan akun admin yang diberikan tim internal.',
      );
    }
    if (!(await verifyPassword(input.password, account.password_hash))) {
      throw new UnauthorizedError('Email atau password salah.');
    }

    return {
      user: toPlatformUser({ ...account, platform_role: account.platform_role }),
    };
  });
}

/**
 * Mengecek apakah sebuah email terdaftar sebagai platform admin aktif.
 *
 * Dipakai alur Google: setelah user memilih akun Google, email dicek lebih
 * dulu. Jika bukan admin, OTP tidak dikirim dan user langsung diberi tahu.
 */
export async function platformCheckEmail(email: string) {
  return withTransaction(async (client) => {
    const result = await client.query<{ platform_role: string | null }>(
      `SELECT pa.role AS platform_role
       FROM ${table('users')} u
       JOIN ${table('platform_admins')} pa ON pa.user_id = u.id
       WHERE lower(u.email) = lower($1) AND u.status = 'active'
       LIMIT 1`,
      [email],
    );

    return { isPlatformAdmin: Boolean(result.rows[0]) };
  });
}

/**
 * Menerbitkan sesi admin platform dari access token Supabase yang sudah
 * terverifikasi (hasil OTP email atau Google OAuth). Email Supabase wajib
 * terdaftar sebagai platform admin yang aktif.
 */
export async function platformSupabaseLogin(
  supabaseAccessToken: string,
  meta: LoginMeta = {},
) {
  const supabaseUser = await verifySupabaseAccessToken(supabaseAccessToken);
  if (!supabaseUser) {
    throw new UnauthorizedError(
      'Sesi verifikasi tidak valid atau sudah kedaluwarsa. Silakan masuk ulang.',
    );
  }

  return withTransaction(async (client) => {
    const result = await client.query<PlatformAdminRow>(
      `SELECT u.id, u.email, u.display_name, u.password_hash, u.status, pa.role AS platform_role
       FROM ${table('users')} u
       JOIN ${table('platform_admins')} pa ON pa.user_id = u.id
       WHERE lower(u.email) = lower($1)
       LIMIT 1`,
      [supabaseUser.email],
    );
    const admin = result.rows[0];
    if (!admin || admin.status !== 'active') {
      throw new ForbiddenError('Akun ini bukan admin platform Omzetly.');
    }

    await client.query(`UPDATE ${table('users')} SET last_login_at = now() WHERE id = $1`, [
      admin.id,
    ]);
    await client.query(
      `INSERT INTO ${table('user_login_events')}
         (user_id, tenant_id, context, ip_address, user_agent)
       VALUES ($1, NULL, 'platform', $2, $3)`,
      [admin.id, meta.ip ?? null, meta.userAgent ?? null],
    );

    return {
      user: toPlatformUser(admin),
      tenants: [],
      scope: 'platform' as const,
      ...issuePlatformTokens({
        userId: admin.id,
        email: admin.email,
        displayName: admin.display_name,
        platformRole: admin.platform_role,
      }),
    };
  });
}

export async function platformRefresh(refreshToken: string) {
  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET, {
      algorithms: ['HS256'],
      issuer: 'omzetly',
      audience: 'omzetly-api',
    }) as jwt.JwtPayload;
  } catch {
    throw new UnauthorizedError('Invalid or expired refresh token');
  }
  if (payload.type !== 'refresh' || payload.scope !== 'platform' || !payload.sub) {
    throw new UnauthorizedError('Invalid refresh token');
  }

  return withTransaction(async (client) => {
    const result = await client.query<{
      id: string;
      email: string;
      display_name: string;
      platform_role: string;
    }>(
      `SELECT u.id, u.email, u.display_name, pa.role AS platform_role
       FROM ${table('users')} u
       JOIN ${table('platform_admins')} pa ON pa.user_id = u.id
       WHERE u.id = $1 AND u.status = 'active'
       LIMIT 1`,
      [payload.sub],
    );
    const admin = result.rows[0];
    if (!admin) throw new UnauthorizedError('Platform admin account is no longer active');

    return {
      user: {
        id: admin.id,
        email: admin.email,
        displayName: admin.display_name,
        role: 'platform_admin',
        platformRole: admin.platform_role,
        tenantId: '',
        tenantName: 'Omzetly Platform',
      },
      scope: 'platform' as const,
      ...issuePlatformTokens({
        userId: admin.id,
        email: admin.email,
        displayName: admin.display_name,
        platformRole: admin.platform_role,
      }),
    };
  });
}

export async function platformMe(userId: string) {
  return withTransaction(async (client) => {
    const result = await client.query<{
      id: string;
      email: string;
      display_name: string;
      platform_role: string;
      last_login_at: Date | null;
    }>(
      `SELECT u.id, u.email, u.display_name, pa.role AS platform_role, u.last_login_at
       FROM ${table('users')} u
       JOIN ${table('platform_admins')} pa ON pa.user_id = u.id
       WHERE u.id = $1 AND u.status = 'active'
       LIMIT 1`,
      [userId],
    );
    const admin = result.rows[0];
    if (!admin) throw new UnauthorizedError('Platform admin account is no longer active');
    return {
      id: admin.id,
      email: admin.email,
      displayName: admin.display_name,
      role: 'platform_admin',
      platformRole: admin.platform_role,
      tenantName: 'Omzetly Platform',
      lastLoginAt: admin.last_login_at,
    };
  });
}
