import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { UnauthorizedError } from '../../common/errors';
import { table } from '../../database/pool';
import { withTransaction } from '../../database/transaction';
import { verifyPassword, type LoginMeta } from '../auth/auth.service';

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
      expiresIn: env.JWT_ACCESS_TTL as jwt.SignOptions['expiresIn'],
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
      expiresIn: env.JWT_REFRESH_TTL as jwt.SignOptions['expiresIn'],
      jwtid: randomUUID(),
    },
  );

  return { accessToken, refreshToken, expiresIn: env.JWT_ACCESS_TTL };
}

export async function platformLogin(
  input: { email: string; password: string },
  meta: LoginMeta = {},
) {
  return withTransaction(async (client) => {
    const result = await client.query<{
      id: string;
      email: string;
      display_name: string;
      password_hash: string | null;
      status: string;
      platform_role: string;
    }>(
      `SELECT u.id, u.email, u.display_name, u.password_hash, u.status, pa.role AS platform_role
       FROM ${table('users')} u
       JOIN ${table('platform_admins')} pa ON pa.user_id = u.id
       WHERE lower(u.email) = lower($1)
       LIMIT 1`,
      [input.email],
    );
    const admin = result.rows[0];
    if (!admin || admin.status !== 'active') {
      throw new UnauthorizedError('Invalid email or password');
    }
    if (!(await verifyPassword(input.password, admin.password_hash))) {
      throw new UnauthorizedError('Invalid email or password');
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

    const identity: PlatformIdentity = {
      userId: admin.id,
      email: admin.email,
      displayName: admin.display_name,
      platformRole: admin.platform_role,
    };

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
      tenants: [],
      scope: 'platform' as const,
      ...issuePlatformTokens(identity),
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
