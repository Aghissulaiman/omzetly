import { createHash, randomInt, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { ConflictError, UnauthorizedError, BadRequestError } from '../../common/errors';
import { assertRealEmail } from '../../common/email';
import { sendVerificationCode } from '../../common/mailer';
import { table } from '../../database/pool';
import { withTransaction } from '../../database/transaction';
import type { Role } from '../../config/constants';

const RESEND_COOLDOWN_MS = 60 * 1000;

function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

function canExposeDevCode(): boolean {
  return env.NODE_ENV !== 'production' && !env.RESEND_API_KEY;
}

async function createTokens(
  client: {
    query: (text: string, values?: unknown[]) => Promise<unknown>;
  },
  identity: { userId: string; tenantId: string; role: string; email: string; displayName: string },
) {
  const accessTokenId = randomUUID();
  const accessToken = jwt.sign(
    {
      sub: identity.userId,
      tid: identity.tenantId,
      role: identity.role,
      type: 'access',
      email: identity.email,
      name: identity.displayName,
    },
    env.JWT_ACCESS_SECRET,
    {
      algorithm: 'HS256',
      issuer: 'omzetly',
      audience: 'omzetly-api',
      expiresIn: env.JWT_ACCESS_TTL as jwt.SignOptions['expiresIn'],
      jwtid: accessTokenId,
    },
  );

  const refreshToken = jwt.sign(
    { sub: identity.userId, tid: identity.tenantId, type: 'refresh' },
    env.JWT_REFRESH_SECRET,
    {
      algorithm: 'HS256',
      issuer: 'omzetly',
      audience: 'omzetly-api',
      expiresIn: env.JWT_REFRESH_TTL as jwt.SignOptions['expiresIn'],
      jwtid: randomUUID(),
    },
  );

  const decoded = jwt.decode(refreshToken) as jwt.JwtPayload;
  await client.query(
    `INSERT INTO ${table('auth_refresh_tokens')}
       (tenant_id, user_id, token_hash, expires_at) VALUES ($1, $2, $3, to_timestamp($4))`,
    [identity.tenantId, identity.userId, hash(refreshToken), decoded.exp],
  );

  return { accessToken, refreshToken, expiresIn: env.JWT_ACCESS_TTL };
}

async function createVerification(
  client: {
    query: (text: string, values?: unknown[]) => Promise<unknown>;
  },
  userId: string,
  email: string,
): Promise<string> {
  const code = generateCode();
  await client.query(
    `INSERT INTO ${table('email_verifications')} (id, user_id, email, code_hash, expires_at)
     VALUES ($1, $2, $3, $4, now() + interval '10 minutes')`,
    [randomUUID(), userId, email, hash(code)],
  );
  return code;
}

export async function startRegistration(input: {
  displayName: string;
  email: string;
  phone: string;
  password: string;
}) {
  let email: string;
  try {
    email = assertRealEmail(input.email);
  } catch (err) {
    throw new BadRequestError(err instanceof Error ? err.message : 'Masukkan alamat email asli yang aktif agar dapat menerima kode OTP.');
  }
  const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);
  const tenantId = randomUUID();
  const displayName = input.displayName.trim();

  let otpCode = '';
  const result = await withTransaction(
    async (client) => {
      const existing = await client.query<{ id: string; email_verified_at: string | null }>(
        `SELECT id, email_verified_at FROM ${table('users')} WHERE lower(email) = lower($1) LIMIT 1`,
        [email],
      );
      const existingUser = existing.rows[0];

      if (existingUser?.email_verified_at) {
        throw new ConflictError('Email sudah terdaftar');
      }

      // Resume an abandoned registration instead of blocking the same email forever.
      if (existingUser) {
        await client.query("SELECT set_config('app.user_id', $1, true)", [existingUser.id]);
        const membership = await client.query<{ tenant_id: string }>(
          `SELECT tenant_id FROM ${table('tenant_memberships')}
           WHERE user_id = $1 AND status = 'active'
           ORDER BY created_at ASC LIMIT 1`,
          [existingUser.id],
        );
        const existingTenantId = membership.rows[0]?.tenant_id;
        if (!existingTenantId) throw new ConflictError('Email sudah terdaftar');

        await client.query("SELECT set_config('app.tenant_id', $1, true)", [existingTenantId]);
        await client.query(
          `UPDATE ${table('users')}
           SET display_name = $1, password_hash = $2, phone = $3, updated_at = now()
           WHERE id = $4`,
          [displayName, passwordHash, input.phone, existingUser.id],
        );
        await client.query(
          `UPDATE ${table('tenants')} SET name = $1, updated_at = now() WHERE id = $2`,
          [displayName, existingTenantId],
        );
        await client.query(
          `UPDATE ${table('email_verifications')}
           SET consumed_at = now()
           WHERE user_id = $1 AND consumed_at IS NULL`,
          [existingUser.id],
        );

        otpCode = await createVerification(client, existingUser.id, email);
        return {
          success: true,
          email,
          userId: existingUser.id,
        };
      }

      const userId = randomUUID();

      await client.query(
        `INSERT INTO ${table('tenants')} (id, name, legal_name, business_type)
         VALUES ($1, $2, $3, $4)`,
        [tenantId, displayName, null, null],
      );
      await client.query(
        `INSERT INTO ${table('users')} (id, email, display_name, password_hash, phone, status)
         VALUES ($1, $2, $3, $4, $5, 'active')`,
        [userId, email, displayName, passwordHash, input.phone],
      );
      await client.query(
        `INSERT INTO ${table('tenant_memberships')} (id, tenant_id, user_id, role, status, joined_at)
         VALUES ($1, $2, $3, 'owner', 'active', now())`,
        [randomUUID(), tenantId, userId],
      );
      await client.query(
        `INSERT INTO ${table('branches')} (id, tenant_id, name, code)
         VALUES ($1, $2, 'Cabang Utama', 'MAIN')`,
        [randomUUID(), tenantId],
      );

      otpCode = await createVerification(client, userId, email);

      return {
        success: true,
        email,
        userId,
      };
    },
    { tenantId },
  );

  await sendVerificationCode(email, otpCode);
  return {
    ...result,
    ...(canExposeDevCode() ? { devCode: otpCode } : {}),
  };
}

export async function verifyOtp(input: { email: string; code: string }) {
  const email = input.email.toLowerCase();
  return withTransaction(async (client) => {
    const userResult = await client.query<{
      id: string;
      email: string;
      display_name: string;
      email_verified_at: string | null;
    }>(
      `SELECT id, email, display_name, email_verified_at FROM ${table('users')} WHERE lower(email) = lower($1) LIMIT 1`,
      [email],
    );
    const user = userResult.rows[0];
    if (!user) throw new BadRequestError('Akun tidak ditemukan');

    const verificationResult = await client.query<{ id: string }>(
      `SELECT id FROM ${table('email_verifications')}
       WHERE user_id = $1 AND email = $2 AND code_hash = $3 AND consumed_at IS NULL AND expires_at > now()
       ORDER BY created_at DESC LIMIT 1`,
      [user.id, email, hash(input.code)],
    );
    const verification = verificationResult.rows[0];
    if (!verification) throw new BadRequestError('Kode OTP salah atau sudah kedaluwarsa');

    await client.query(
      `UPDATE ${table('email_verifications')} SET consumed_at = now() WHERE id = $1`,
      [verification.id],
    );
    await client.query(
      `UPDATE ${table('users')} SET email_verified_at = now(), updated_at = now() WHERE id = $1`,
      [user.id],
    );

    await client.query("SELECT set_config('app.user_id', $1, true)", [user.id]);
    const membershipResult = await client.query<{
      tenantId: string;
      tenantName: string;
      role: Role;
      onboardingCompleted: boolean;
    }>(
      `SELECT m.tenant_id AS "tenantId", t.name AS "tenantName", m.role,
              (t.onboarding_completed_at IS NOT NULL) AS "onboardingCompleted"
       FROM ${table('tenant_memberships')} m
       JOIN ${table('tenants')} t ON t.id = m.tenant_id
       WHERE m.user_id = $1 AND m.status = 'active'
       ORDER BY m.created_at ASC`,
      [user.id],
    );
    const membership = membershipResult.rows[0];
    if (!membership) throw new UnauthorizedError('Tidak ada keanggotaan aktif');
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [membership.tenantId]);

    const tokens = await createTokens(client, {
      userId: user.id,
      tenantId: membership.tenantId,
      role: membership.role,
      email: user.email,
      displayName: user.display_name,
    });

    return {
      success: true,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
        role: membership.role,
        tenantId: membership.tenantId,
        tenantName: membership.tenantName,
        onboardingCompleted: membership.onboardingCompleted,
      },
      tenants: [
        {
          tenantId: membership.tenantId,
          tenantName: membership.tenantName,
          role: membership.role,
          status: 'active',
          onboardingCompleted: membership.onboardingCompleted,
        },
      ],
    };
  });
}

export async function resendOtp(emailRaw: string) {
  const email = emailRaw.toLowerCase();
  let otpCode = '';
  const result = await withTransaction(async (client) => {
    const userResult = await client.query<{ id: string; email_verified_at: string | null }>(
      `SELECT id, email_verified_at FROM ${table('users')} WHERE lower(email) = lower($1) LIMIT 1`,
      [email],
    );
    const user = userResult.rows[0];
    if (!user) throw new BadRequestError('Akun tidak ditemukan');
    if (user.email_verified_at) throw new BadRequestError('Email sudah terverifikasi');

    const last = await client.query<{ created_at: string }>(
      `SELECT created_at FROM ${table('email_verifications')} WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [user.id],
    );
    const lastAt = last.rows[0]?.created_at;
    if (lastAt) {
      const elapsed = Date.now() - new Date(lastAt).getTime();
      if (elapsed < RESEND_COOLDOWN_MS) {
        throw new BadRequestError(
          `Tunggu ${Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000)} detik sebelum kirim ulang`,
        );
      }
    }

    otpCode = await createVerification(client, user.id, email);
    return {
      success: true,
      resendAfterSeconds: 60,
    };
  });

  await sendVerificationCode(email, otpCode);
  return {
    ...result,
    ...(canExposeDevCode() ? { devCode: otpCode } : {}),
  };
}

export async function cancelRegistration(emailRaw: string) {
  const email = emailRaw.toLowerCase();

  return withTransaction(async (client) => {
    const userResult = await client.query<{
      id: string;
      email_verified_at: Date | null;
    }>(
      `SELECT id, email_verified_at FROM ${table('users')} WHERE lower(email) = lower($1) LIMIT 1`,
      [email],
    );
    const user = userResult.rows[0];
    if (!user) return { success: true, cancelled: false };
    if (user.email_verified_at) {
      throw new BadRequestError('Akun sudah terverifikasi. Silakan masuk untuk melanjutkan.');
    }

    await client.query("SELECT set_config('app.user_id', $1, true)", [user.id]);
    const memberships = await client.query<{ tenant_id: string }>(
      `SELECT tenant_id FROM ${table('tenant_memberships')} WHERE user_id = $1`,
      [user.id],
    );

    try {
      await client.query(`DELETE FROM ${table('email_verifications')} WHERE user_id = $1`, [
        user.id,
      ]);
      await client.query(`DELETE FROM ${table('user_login_events')} WHERE user_id = $1`, [user.id]);

      for (const membership of memberships.rows) {
        await client.query("SELECT set_config('app.tenant_id', $1, true)", [membership.tenant_id]);
        await client.query(
          `DELETE FROM ${table('auth_refresh_tokens')} WHERE tenant_id = $1 AND user_id = $2`,
          [membership.tenant_id, user.id],
        );
        await client.query(
          `DELETE FROM ${table('tenant_memberships')} WHERE tenant_id = $1 AND user_id = $2`,
          [membership.tenant_id, user.id],
        );
        await client.query(`DELETE FROM ${table('tenant_roles')} WHERE tenant_id = $1`, [
          membership.tenant_id,
        ]);
        await client.query(`DELETE FROM ${table('branches')} WHERE tenant_id = $1`, [
          membership.tenant_id,
        ]);
        await client.query(`DELETE FROM ${table('tenants')} WHERE id = $1`, [membership.tenant_id]);
      }

      await client.query(`DELETE FROM ${table('users')} WHERE id = $1`, [user.id]);
    } catch (error) {
      if (error instanceof BadRequestError) throw error;
      throw new BadRequestError(
        'Pendaftaran tidak dapat dibatalkan karena sudah ada data terkait.',
      );
    }

    return { success: true, cancelled: true };
  });
}

export async function cancelOnboarding(userId: string, tenantId: string) {
  return withTransaction(
    async (client) => {
      const tenantResult = await client.query<{
        onboarding_completed_at: Date | null;
      }>(`SELECT onboarding_completed_at FROM ${table('tenants')} WHERE id = $1`, [tenantId]);
      const tenant = tenantResult.rows[0];
      if (!tenant) throw new BadRequestError('Akun tidak ditemukan.');

      // Step 4 users have completed onboarding but have not paid yet. They can
      // still cancel. Once a paid subscription is active, deleting the account
      // from the registration flow is no longer allowed.
      const activeSubscription = await client.query<{ count: string }>(
        `SELECT count(*) AS count FROM ${table('subscriptions')}
         WHERE tenant_id = $1
           AND status IN ('active', 'trialing')
           AND (current_period_end IS NULL OR current_period_end > now())`,
        [tenantId],
      );
      if (Number(activeSubscription.rows[0]?.count ?? 0) > 0) {
        throw new BadRequestError(
          'Langganan sudah aktif. Akun tidak dapat dibatalkan dari halaman ini.',
        );
      }

      const members = await client.query<{ count: string }>(
        `SELECT count(*) AS count FROM ${table('tenant_memberships')}
         WHERE tenant_id = $1 AND status = 'active'`,
        [tenantId],
      );
      if (Number(members.rows[0]?.count ?? 0) > 1) {
        throw new BadRequestError('Tidak dapat membatalkan karena sudah ada anggota tim.');
      }

      // Clear tenant context so the self-membership policy can see the user's
      // memberships in other tenants.
      await client.query("SELECT set_config('app.tenant_id', '', true)");
      const otherMemberships = await client.query<{ count: string }>(
        `SELECT count(*) AS count FROM ${table('tenant_memberships')}
         WHERE user_id = $1 AND tenant_id <> $2`,
        [userId, tenantId],
      );
      const deleteUser = Number(otherMemberships.rows[0]?.count ?? 0) === 0;
      await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);

      try {
        await client.query(
          `DELETE FROM ${table('auth_refresh_tokens')} WHERE tenant_id = $1 AND user_id = $2`,
          [tenantId, userId],
        );
        await client.query(`DELETE FROM ${table('user_login_events')} WHERE user_id = $1`, [
          userId,
        ]);
        await client.query(`DELETE FROM ${table('email_verifications')} WHERE user_id = $1`, [
          userId,
        ]);
        await client.query(
          `DELETE FROM ${table('tenant_memberships')} WHERE tenant_id = $1 AND user_id = $2`,
          [tenantId, userId],
        );
        await client.query(`DELETE FROM ${table('tenant_roles')} WHERE tenant_id = $1`, [tenantId]);
        await client.query(`DELETE FROM ${table('branches')} WHERE tenant_id = $1`, [tenantId]);
        await client.query(`DELETE FROM ${table('tenants')} WHERE id = $1`, [tenantId]);
        if (deleteUser) {
          await client.query(`DELETE FROM ${table('users')} WHERE id = $1`, [userId]);
        }
      } catch (error) {
        if (error instanceof BadRequestError) throw error;
        throw new BadRequestError(
          'Pendaftaran tidak dapat dibatalkan karena sudah ada data usaha.',
        );
      }

      return { success: true };
    },
    { tenantId, userId },
  );
}

export async function completeOnboarding(
  userId: string,
  tenantId: string,
  input: {
    displayName: string;
    businessName: string;
    businessType: string;
    currency: string;
    monthlyTarget?: string | number;
    city?: string | null;
    employeeScale?: string | null;
  },
) {
  return withTransaction(
    async (client) => {
      await client.query(
        `UPDATE ${table('tenants')}
         SET name = $1, business_type = $2, currency = $3, monthly_target = $4, city = $5, employee_scale = $6,
             onboarding_completed_at = now(), updated_at = now()
         WHERE id = $7`,
        [
          input.businessName,
          input.businessType,
          input.currency.toUpperCase(),
          input.monthlyTarget !== undefined && input.monthlyTarget !== ''
            ? String(input.monthlyTarget)
            : null,
          input.city || null,
          input.employeeScale || null,
          tenantId,
        ],
      );
      await client.query(
        `UPDATE ${table('users')} SET display_name = $1, updated_at = now() WHERE id = $2`,
        [input.displayName, userId],
      );

      return {
        success: true,
        tenant: {
          id: tenantId,
          name: input.businessName,
          businessType: input.businessType,
          currency: input.currency.toUpperCase(),
          onboardingCompleted: true,
        },
      };
    },
    { tenantId, userId },
  );
}

/**
 * Finalisasi registrasi multi-step (tanpa OTP saat register).
 * Membuat akun + profil usaha + menyimpan pilihan paket.
 * Tidak mengeluarkan session aplikasi (user harus login OTP setelah ini).
 */
export async function finalizeRegistration(input: {
  account: { displayName: string; email: string; phone: string; password: string };
  profile: {
    displayName: string;
    businessName: string;
    businessType: string;
    currency: string;
    monthlyTarget?: string | number;
    city?: string | null;
    employeeScale?: string | null;
  };
  selectedPlanId?: string | null;
}) {
  let email: string;
  try {
    email = assertRealEmail(input.account.email);
  } catch (err) {
    throw new BadRequestError(err instanceof Error ? err.message : 'Masukkan alamat email asli yang aktif.');
  }
  const passwordHash = await bcrypt.hash(input.account.password, env.BCRYPT_ROUNDS);
  const accountName = input.account.displayName.trim();
  const profileName = input.profile.displayName.trim() || accountName;
  const businessName = input.profile.businessName.trim();

  return withTransaction(async (client) => {
    const existing = await client.query<{ id: string; email_verified_at: string | null }>(
      `SELECT id, email_verified_at FROM ${table('users')} WHERE lower(email) = lower($1) LIMIT 1`,
      [email],
    );
    const existingUser = existing.rows[0];

    if (existingUser) {
      await client.query("SELECT set_config('app.user_id', $1, true)", [existingUser.id]);
      const membershipResult = await client.query<{ tenantId: string; role: string }>(
        `SELECT m.tenant_id AS "tenantId", m.role
         FROM ${table('tenant_memberships')} m
         WHERE m.user_id = $1 AND m.status = 'active'
         ORDER BY m.created_at ASC LIMIT 1`,
        [existingUser.id],
      );
      const membership = membershipResult.rows[0];
      if (membership) {
        await client.query("SELECT set_config('app.tenant_id', $1, true)", [membership.tenantId]);
        const activeSub = await client.query<{ count: string }>(
          `SELECT count(*) AS count FROM ${table('subscriptions')}
           WHERE tenant_id = $1 AND status IN ('active','trialing')
             AND (current_period_end IS NULL OR current_period_end > now())`,
          [membership.tenantId],
        );
        const hasActiveSub = Number(activeSub.rows[0]?.count ?? 0) > 0;
        if (hasActiveSub) {
          throw new ConflictError('Email sudah terdaftar. Silakan masuk.');
        }

        // Belum ada langganan aktif: izinkan lanjutkan/finalisasi ulang (update profil & password)
        await client.query(
          `UPDATE ${table('users')}
           SET display_name = $1, password_hash = $2, phone = $3, updated_at = now()
           WHERE id = $4`,
          [profileName || accountName, passwordHash, input.account.phone, existingUser.id],
        );
        await client.query(
          `UPDATE ${table('tenants')}
           SET name = $1, business_type = $2, currency = $3, monthly_target = $4, city = $5, employee_scale = $6,
               onboarding_completed_at = now(), updated_at = now()
           WHERE id = $7`,
          [
            businessName,
            input.profile.businessType,
            (input.profile.currency || 'IDR').toUpperCase(),
            input.profile.monthlyTarget !== undefined && input.profile.monthlyTarget !== '' ? String(input.profile.monthlyTarget) : null,
            input.profile.city || null,
            input.profile.employeeScale || null,
            membership.tenantId,
          ],
        );
        return {
          success: true,
          email,
          userId: existingUser.id,
          tenantId: membership.tenantId,
          selectedPlanId: input.selectedPlanId ?? null,
        };
      }

      // User ada tapi tanpa membership valid: bersihkan user lama (belum bisa dipakai)
      await client.query(`DELETE FROM ${table('email_verifications')} WHERE user_id = $1`, [existingUser.id]);
      await client.query(`DELETE FROM ${table('users')} WHERE id = $1`, [existingUser.id]);
    }

    const tenantId = randomUUID();
    const userId = randomUUID();
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
    await client.query("SELECT set_config('app.user_id', $1, true)", [userId]);

    await client.query(
      `INSERT INTO ${table('tenants')}
         (id, name, legal_name, business_type, currency, monthly_target, city, employee_scale, onboarding_completed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())`,
      [
        tenantId,
        businessName,
        null,
        input.profile.businessType,
        (input.profile.currency || 'IDR').toUpperCase(),
        input.profile.monthlyTarget !== undefined && input.profile.monthlyTarget !== '' ? String(input.profile.monthlyTarget) : null,
        input.profile.city || null,
        input.profile.employeeScale || null,
      ],
    );
    await client.query(
      `INSERT INTO ${table('users')} (id, email, display_name, password_hash, phone, status)
       VALUES ($1, $2, $3, $4, $5, 'active')`,
      [userId, email, profileName || accountName, passwordHash, input.account.phone],
    );
    await client.query(
      `INSERT INTO ${table('tenant_memberships')} (id, tenant_id, user_id, role, status, joined_at)
       VALUES ($1, $2, $3, 'owner', 'active', now())`,
      [randomUUID(), tenantId, userId],
    );
    await client.query(
      `INSERT INTO ${table('branches')} (id, tenant_id, name, code)
       VALUES ($1, $2, 'Cabang Utama', 'MAIN')`,
      [randomUUID(), tenantId],
    );

    // Simpan pilihan paket (best-effort): jika ada tabel/kolom mendukung, lewati aman.
    // Pilihan paket utama dipakai saat user login & buka halaman langganan.
    void input.selectedPlanId;

    return {
      success: true,
      email,
      userId,
      tenantId,
      selectedPlanId: input.selectedPlanId ?? null,
    };
  });
}

/**
 * Menyelesaikan registrasi setelah email diverifikasi oleh Supabase Auth.
 * Idempotent: jika user sudah ada & terverifikasi, cukup kembalikan session.
 */
export async function completeRegistration(input: {
  displayName: string;
  email: string;
  phone: string;
  password: string;
}) {
  let email: string;
  try {
    email = assertRealEmail(input.email);
  } catch (err) {
    throw new BadRequestError(err instanceof Error ? err.message : 'Masukkan alamat email asli yang aktif agar dapat menerima kode OTP.');
  }
  const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);
  const displayName = input.displayName.trim();

  return withTransaction(async (client) => {
    const existing = await client.query<{
      id: string;
      email: string;
      display_name: string;
      email_verified_at: string | null;
    }>(
      `SELECT id, email, display_name, email_verified_at FROM ${table('users')} WHERE lower(email) = lower($1) LIMIT 1`,
      [email],
    );
    const existingUser = existing.rows[0];

    if (existingUser) {
      await client.query("SELECT set_config('app.user_id', $1, true)", [existingUser.id]);

      // Update profil dasar + tandai terverifikasi (sumber kebenaran verifikasi: Supabase OTP)
      await client.query(
        `UPDATE ${table('users')}
         SET display_name = $1, password_hash = $2, phone = $3,
             email_verified_at = COALESCE(email_verified_at, now()), updated_at = now()
         WHERE id = $4`,
        [displayName, passwordHash, input.phone, existingUser.id],
      );

      const membershipResult = await client.query<{
        tenantId: string;
        tenantName: string;
        role: Role;
        onboardingCompleted: boolean;
      }>(
        `SELECT m.tenant_id AS "tenantId", t.name AS "tenantName", m.role,
                (t.onboarding_completed_at IS NOT NULL) AS "onboardingCompleted"
         FROM ${table('tenant_memberships')} m
         JOIN ${table('tenants')} t ON t.id = m.tenant_id
         WHERE m.user_id = $1 AND m.status = 'active'
         ORDER BY m.created_at ASC`,
        [existingUser.id],
      );
      const membership = membershipResult.rows[0];
      if (!membership) throw new UnauthorizedError('Tidak ada keanggotaan aktif');
      await client.query("SELECT set_config('app.tenant_id', $1, true)", [membership.tenantId]);

      const tokens = await createTokens(client, {
        userId: existingUser.id,
        tenantId: membership.tenantId,
        role: membership.role,
        email,
        displayName,
      });

      return {
        success: true,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresIn: tokens.expiresIn,
        user: {
          id: existingUser.id,
          email,
          displayName,
          role: membership.role,
          tenantId: membership.tenantId,
          tenantName: membership.tenantName,
          onboardingCompleted: membership.onboardingCompleted,
        },
        tenants: membershipResult.rows.map((m) => ({
          tenantId: m.tenantId,
          tenantName: m.tenantName,
          role: m.role,
          status: 'active',
          onboardingCompleted: m.onboardingCompleted,
        })),
      };
    }

    // User baru: buat tenant + user + membership + branch
    const tenantId = randomUUID();
    const userId = randomUUID();
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
    await client.query("SELECT set_config('app.user_id', $1, true)", [userId]);

    await client.query(
      `INSERT INTO ${table('tenants')} (id, name, legal_name, business_type)
       VALUES ($1, $2, $3, $4)`,
      [tenantId, displayName, null, null],
    );
    await client.query(
      `INSERT INTO ${table('users')} (id, email, display_name, password_hash, phone, status, email_verified_at)
       VALUES ($1, $2, $3, $4, $5, 'active', now())`,
      [userId, email, displayName, passwordHash, input.phone],
    );
    await client.query(
      `INSERT INTO ${table('tenant_memberships')} (id, tenant_id, user_id, role, status, joined_at)
       VALUES ($1, $2, $3, 'owner', 'active', now())`,
      [randomUUID(), tenantId, userId],
    );
    await client.query(
      `INSERT INTO ${table('branches')} (id, tenant_id, name, code)
       VALUES ($1, $2, 'Cabang Utama', 'MAIN')`,
      [randomUUID(), tenantId],
    );

    const tokens = await createTokens(client, {
      userId,
      tenantId,
      role: 'owner',
      email,
      displayName,
    });

    return {
      success: true,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      user: {
        id: userId,
        email,
        displayName,
        role: 'owner' as Role,
        tenantId,
        tenantName: displayName,
        onboardingCompleted: false,
      },
      tenants: [
        {
          tenantId,
          tenantName: displayName,
          role: 'owner' as Role,
          status: 'active',
          onboardingCompleted: false,
        },
      ],
    };
  });
}

/**
 * Sinkronisasi user OAuth (Google) ke DB aplikasi.
 * Idempotent: jika user sudah ada, update profil & verifikasi lalu kembalikan session.
 * Jika belum ada, buat tenant + user (tanpa password) lalu kembalikan session.
 */
export async function completeOAuthRegistration(input: {
  displayName: string;
  email: string;
  phone?: string;
}) {
  let email: string;
  try {
    email = assertRealEmail(input.email);
  } catch (err) {
    throw new BadRequestError(err instanceof Error ? err.message : 'Masukkan alamat email asli yang aktif agar dapat menerima kode OTP.');
  }
  const displayName = input.displayName.trim() || email.split('@')[0] || 'Pengguna';
  const phone = input.phone?.trim() || null;

  const run = () => withTransaction(async (client) => {
    const existing = await client.query<{
      id: string;
      email: string;
      display_name: string;
    }>(
      `SELECT id, email, display_name FROM ${table('users')} WHERE lower(email) = lower($1) LIMIT 1`,
      [email],
    );
    const existingUser = existing.rows[0];

    if (existingUser) {
      await client.query("SELECT set_config('app.user_id', $1, true)", [existingUser.id]);
      await client.query(
        `UPDATE ${table('users')}
         SET display_name = COALESCE(NULLIF($1, ''), display_name),
             phone = COALESCE($2, phone),
             email_verified_at = COALESCE(email_verified_at, now()),
             updated_at = now()
         WHERE id = $3`,
        [displayName, phone, existingUser.id],
      );

      const membershipResult = await client.query<{
        tenantId: string;
        tenantName: string;
        role: Role;
        onboardingCompleted: boolean;
      }>(
        `SELECT m.tenant_id AS "tenantId", t.name AS "tenantName", m.role,
                (t.onboarding_completed_at IS NOT NULL) AS "onboardingCompleted"
         FROM ${table('tenant_memberships')} m
         JOIN ${table('tenants')} t ON t.id = m.tenant_id
         WHERE m.user_id = $1 AND m.status = 'active'
         ORDER BY m.created_at ASC`,
        [existingUser.id],
      );
      const membership = membershipResult.rows[0];
      if (!membership) throw new UnauthorizedError('Tidak ada keanggotaan aktif');
      await client.query("SELECT set_config('app.tenant_id', $1, true)", [membership.tenantId]);

      const tokens = await createTokens(client, {
        userId: existingUser.id,
        tenantId: membership.tenantId,
        role: membership.role,
        email,
        displayName: existingUser.display_name || displayName,
      });

      return {
        success: true,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresIn: tokens.expiresIn,
        user: {
          id: existingUser.id,
          email,
          displayName: existingUser.display_name || displayName,
          role: membership.role,
          tenantId: membership.tenantId,
          tenantName: membership.tenantName,
          onboardingCompleted: membership.onboardingCompleted,
        },
        tenants: membershipResult.rows.map((m) => ({
          tenantId: m.tenantId,
          tenantName: m.tenantName,
          role: m.role,
          status: 'active',
          onboardingCompleted: m.onboardingCompleted,
        })),
      };
    }

    const tenantId = randomUUID();
    const userId = randomUUID();
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
    await client.query("SELECT set_config('app.user_id', $1, true)", [userId]);

    await client.query(
      `INSERT INTO ${table('tenants')} (id, name, legal_name, business_type)
       VALUES ($1, $2, $3, $4)`,
      [tenantId, displayName, null, null],
    );
    await client.query(
      `INSERT INTO ${table('users')} (id, email, display_name, password_hash, phone, status, email_verified_at)
       VALUES ($1, $2, $3, NULL, $4, 'active', now())`,
      [userId, email, displayName, phone],
    );
    await client.query(
      `INSERT INTO ${table('tenant_memberships')} (id, tenant_id, user_id, role, status, joined_at)
       VALUES ($1, $2, $3, 'owner', 'active', now())`,
      [randomUUID(), tenantId, userId],
    );
    await client.query(
      `INSERT INTO ${table('branches')} (id, tenant_id, name, code)
       VALUES ($1, $2, 'Cabang Utama', 'MAIN')`,
      [randomUUID(), tenantId],
    );

    const tokens = await createTokens(client, {
      userId,
      tenantId,
      role: 'owner',
      email,
      displayName,
    });

    return {
      success: true,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      user: {
        id: userId,
        email,
        displayName,
        role: 'owner' as Role,
        tenantId,
        tenantName: displayName,
        onboardingCompleted: false,
      },
      tenants: [
        {
          tenantId,
          tenantName: displayName,
          role: 'owner' as Role,
          status: 'active',
          onboardingCompleted: false,
        },
      ],
    };
  });

  try {
    return await run();
  } catch (err: any) {
    // Race condition (double callback): jika insert bentrok unique, coba ambil user yang sudah ada.
    if (err?.code === '23505') {
      return await run();
    }
    throw err;
  }
}
