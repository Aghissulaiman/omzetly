import { createHash, randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import type { Role } from '../../config/constants';
import { ConflictError, UnauthorizedError, BadRequestError } from '../../common/errors';
import { assertRealEmail } from '../../common/email';
import { table } from '../../database/pool';
import { withTransaction } from '../../database/transaction';
import type { LoginInput, RegisterInput } from './auth.schema';

interface Identity {
  userId: string;
  tenantId: string;
  role: Role;
  email: string;
  displayName: string;
}

interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

export interface LoginMeta {
  ip?: string;
  userAgent?: string;
}

async function recordLoginEvent(
  client: PoolClient,
  userId: string,
  tenantId: string | null,
  context: 'tenant' | 'platform',
  meta: LoginMeta = {},
): Promise<void> {
  await client.query(
    `INSERT INTO ${table('user_login_events')}
       (user_id, tenant_id, context, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, tenantId, context, meta.ip ?? null, meta.userAgent ?? null],
  );
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, env.BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string | null): Promise<boolean> {
  if (!hash) return false;
  return bcrypt.compare(password, hash);
}

/**
 * Gate for passwordless OTP login: only emails that already belong to an
 * active Omzetly account may receive a login code.
 */
export async function checkUserEmail(email: string) {
  return withTransaction(async (client) => {
    const result = await client.query(
      `SELECT 1 FROM ${table('users')} WHERE lower(email) = lower($1) AND status = 'active' LIMIT 1`,
      [email],
    );
    return { exists: Boolean(result.rows[0]) };
  });
}

async function issueTokens(client: PoolClient, identity: Identity): Promise<TokenPair> {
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
    [identity.tenantId, identity.userId, hashToken(refreshToken), decoded.exp],
  );

  return { accessToken, refreshToken, expiresIn: env.JWT_ACCESS_TTL };
}

async function findMemberships(
  client: PoolClient,
  userId: string,
): Promise<
  Array<{
    tenantId: string;
    tenantName: string;
    role: Role;
    status: string;
    onboardingCompleted: boolean;
  }>
> {
  const result = await client.query<{
    tenant_id: string;
    tenant_name: string;
    role: Role;
    status: string;
    onboarding_completed_at: Date | null;
  }>(
    `SELECT m.tenant_id, t.name AS tenant_name, m.role, m.status, t.onboarding_completed_at
     FROM ${table('tenant_memberships')} m
     JOIN ${table('tenants')} t ON t.id = m.tenant_id
     WHERE m.user_id = $1 AND m.status = 'active' AND t.status = 'active'
     ORDER BY m.created_at ASC`,
    [userId],
  );
  return result.rows.map((row) => ({
    tenantId: row.tenant_id,
    tenantName: row.tenant_name,
    role: row.role,
    status: row.status,
    onboardingCompleted: row.onboarding_completed_at !== null,
  }));
}

export async function register(input: RegisterInput) {
  let email: string;
  try {
    email = assertRealEmail(input.email);
  } catch (err) {
    throw new BadRequestError(err instanceof Error ? err.message : 'Masukkan alamat email asli yang aktif agar dapat menerima kode OTP.');
  }
  const tenantId = randomUUID();
  const userId = randomUUID();
  const passwordHash = await hashPassword(input.password);

  return withTransaction(
    async (client) => {
      const existing = await client.query(
        `SELECT 1 FROM ${table('users')} WHERE lower(email) = lower($1)`,
        [email],
      );
      if (existing.rowCount) throw new ConflictError('Email is already registered');

      await client.query(
        `INSERT INTO ${table('tenants')} (id, name, legal_name, business_type, onboarding_completed_at)
       VALUES ($1, $2, $3, $4, now())`,
        [tenantId, input.tenantName, input.legalName ?? null, input.businessType ?? null],
      );
      await client.query(
        `INSERT INTO ${table('users')} (id, email, display_name, password_hash, email_verified_at)
       VALUES ($1, $2, $3, $4, now())`,
        [userId, email, input.displayName, passwordHash],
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

      const identity: Identity = {
        userId,
        tenantId,
        role: 'owner',
        email,
        displayName: input.displayName,
      };
      const tokens = await issueTokens(client, identity);
      await recordLoginEvent(client, userId, tenantId, 'tenant');

      return {
        user: { id: userId, email: identity.email, displayName: input.displayName, role: 'owner' },
        tenant: { id: tenantId, name: input.tenantName },
        tenants: [{ tenantId, tenantName: input.tenantName, role: 'owner' as Role }],
        ...tokens,
      };
    },
    { tenantId, userId },
  );
}

export async function login(input: LoginInput, meta: LoginMeta = {}) {
  return withTransaction(
    async (client) => {
      const result = await client.query<{
        id: string;
        email: string;
        display_name: string;
        password_hash: string | null;
        status: string;
        email_verified_at: string | null;
      }>(
        `SELECT id, email, display_name, password_hash, status, email_verified_at FROM ${table('users')} WHERE lower(email) = lower($1) LIMIT 1`,
        [input.email],
      );
      const user = result.rows[0];
      if (!user || user.status !== 'active')
        throw new UnauthorizedError('Invalid email or password');
      if (!(await verifyPassword(input.password, user.password_hash))) {
        throw new UnauthorizedError('Invalid email or password');
      }
      if (!user.email_verified_at) {
        throw new UnauthorizedError(
          'Email belum diverifikasi. Selesaikan verifikasi OTP terlebih dahulu.',
        );
      }

      await client.query("SELECT set_config('app.user_id', $1, false)", [user.id]);
      const memberships = await findMemberships(client, user.id);
      const membership = input.tenantId
        ? memberships.find((item) => item.tenantId === input.tenantId)
        : memberships[0];
      if (!membership) throw new UnauthorizedError('No active membership for the selected tenant');

      await client.query("SELECT set_config('app.tenant_id', $1, false)", [membership.tenantId]);
      await client.query(`UPDATE ${table('users')} SET last_login_at = now() WHERE id = $1`, [
        user.id,
      ]);

      const tokens = await issueTokens(client, {
        userId: user.id,
        tenantId: membership.tenantId,
        role: membership.role,
        email: user.email,
        displayName: user.display_name,
      });
      await recordLoginEvent(client, user.id, membership.tenantId, 'tenant', meta);

      return {
        user: {
          id: user.id,
          email: user.email,
          displayName: user.display_name,
          role: membership.role,
          tenantId: membership.tenantId,
          tenantName: membership.tenantName,
          onboardingCompleted: membership.onboardingCompleted,
        },
        tenants: memberships,
        ...tokens,
      };
    },
    { userId: undefined },
  );
}

export async function refresh(refreshToken: string) {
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
  if (payload.type !== 'refresh' || !payload.sub || !payload.tid) {
    throw new UnauthorizedError('Invalid refresh token');
  }

  return withTransaction(
    async (client) => {
      const result = await client.query<{
        id: string;
        user_id: string;
        tenant_id: string;
      }>(
        `SELECT id, user_id, tenant_id FROM ${table('auth_refresh_tokens')}
       WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now() LIMIT 1`,
        [hashToken(refreshToken)],
      );
      const stored = result.rows[0];
      if (!stored) throw new UnauthorizedError('Refresh token has been revoked or expired');

      const membership = await client.query<{ role: Role }>(
        `SELECT role FROM ${table('tenant_memberships')}
       WHERE tenant_id = $1 AND user_id = $2 AND status = 'active' LIMIT 1`,
        [stored.tenant_id, stored.user_id],
      );
      const user = await client.query<{ email: string; display_name: string }>(
        `SELECT email, display_name FROM ${table('users')} WHERE id = $1 AND status = 'active'`,
        [stored.user_id],
      );
      const role = membership.rows[0]?.role;
      if (!role || !user.rows[0]) throw new UnauthorizedError('Account is no longer active');

      await client.query(
        `UPDATE ${table('auth_refresh_tokens')} SET revoked_at = now() WHERE id = $1`,
        [stored.id],
      );

      const tokens = await issueTokens(client, {
        userId: stored.user_id,
        tenantId: stored.tenant_id,
        role,
        email: user.rows[0].email,
        displayName: user.rows[0].display_name,
      });
      return tokens;
    },
    { tenantId: payload.tid, userId: payload.sub },
  );
}

export async function logout(refreshToken: string | undefined, userId: string, tenantId: string) {
  return withTransaction(
    async (client) => {
      if (refreshToken) {
        await client.query(
          `UPDATE ${table('auth_refresh_tokens')} SET revoked_at = now()
         WHERE tenant_id = $1 AND user_id = $2 AND token_hash = $3 AND revoked_at IS NULL`,
          [tenantId, userId, hashToken(refreshToken)],
        );
      } else {
        await client.query(
          `UPDATE ${table('auth_refresh_tokens')} SET revoked_at = now()
         WHERE tenant_id = $1 AND user_id = $2 AND revoked_at IS NULL`,
          [tenantId, userId],
        );
      }
      return { revoked: true };
    },
    { tenantId, userId },
  );
}

export async function switchTenant(userId: string, tenantId: string) {
  return withTransaction(
    async (client) => {
      const membership = await client.query<{
        role: Role;
        tenant_name: string;
        email: string;
        display_name: string;
      }>(
        `SELECT m.role, t.name AS tenant_name, u.email, u.display_name
       FROM ${table('tenant_memberships')} m
       JOIN ${table('tenants')} t ON t.id = m.tenant_id
       JOIN ${table('users')} u ON u.id = m.user_id
       WHERE m.tenant_id = $1 AND m.user_id = $2 AND m.status = 'active' AND t.status = 'active' LIMIT 1`,
        [tenantId, userId],
      );
      const row = membership.rows[0];
      if (!row) throw new UnauthorizedError('No active membership for the selected tenant');

      const tokens = await issueTokens(client, {
        userId,
        tenantId,
        role: row.role,
        email: row.email,
        displayName: row.display_name,
      });
      return { tenant: { id: tenantId, name: row.tenant_name }, role: row.role, ...tokens };
    },
    { tenantId, userId },
  );
}

export async function me(userId: string, tenantId: string) {
  return withTransaction(
    async (client) => {
      const result = await client.query<{
        id: string;
        email: string;
        display_name: string;
        role: Role;
        tenant_name: string;
        last_login_at: Date | null;
      }>(
        `SELECT u.id, u.email, u.display_name, m.role, t.name AS tenant_name, u.last_login_at
       FROM ${table('users')} u
       JOIN ${table('tenant_memberships')} m ON m.user_id = u.id AND m.tenant_id = $2
       JOIN ${table('tenants')} t ON t.id = $2
       WHERE u.id = $1 AND m.status = 'active' LIMIT 1`,
        [userId, tenantId],
      );
      const row = result.rows[0];
      if (!row) throw new UnauthorizedError('Account is not active in this tenant');

      return {
        id: row.id,
        email: row.email,
        displayName: row.display_name,
        role: row.role,
        tenant: { id: tenantId, name: row.tenant_name },
        lastLoginAt: row.last_login_at,
      };
    },
    { tenantId, userId },
  );
}

/**
 * Issues a short tenant-scoped session for a platform admin acting as a user.
 * Used by the admin console "Login as user" action.
 */
export async function impersonate(targetUserId: string, tenantId?: string) {
  return withTransaction(
    async (client) => {
      const params: unknown[] = [targetUserId];
      let tenantFilter = '';
      if (tenantId) {
        params.push(tenantId);
        tenantFilter = `AND m.tenant_id = $${params.length}`;
      }

      const membership = await client.query<{
        tenant_id: string;
        tenant_name: string;
        role: Role;
        email: string;
        display_name: string;
      }>(
        `SELECT m.tenant_id, t.name AS tenant_name, m.role, u.email, u.display_name
         FROM ${table('tenant_memberships')} m
         JOIN ${table('tenants')} t ON t.id = m.tenant_id
         JOIN ${table('users')} u ON u.id = m.user_id
         WHERE m.user_id = $1 AND m.status = 'active'
           AND t.status = 'active' AND u.status = 'active'
           ${tenantFilter}
         ORDER BY m.created_at ASC
         LIMIT 1`,
        params,
      );
      const row = membership.rows[0];
      if (!row) throw new UnauthorizedError('User has no active tenant membership');

      const tokens = await issueTokens(client, {
        userId: targetUserId,
        tenantId: row.tenant_id,
        role: row.role,
        email: row.email,
        displayName: row.display_name,
      });
      await recordLoginEvent(client, targetUserId, row.tenant_id, 'tenant', {
        userAgent: 'platform-admin-impersonation',
      });

      return {
        ...tokens,
        user: {
          id: targetUserId,
          email: row.email,
          displayName: row.display_name,
          role: row.role,
          tenantId: row.tenant_id,
          tenantName: row.tenant_name,
        },
        tenants: [
          {
            tenantId: row.tenant_id,
            tenantName: row.tenant_name,
            role: row.role,
          },
        ],
      };
    },
    { tenantId, userId: targetUserId },
  );
}

export async function resetPassword(input: { email: string; password: string }) {
  const passwordHash = await hashPassword(input.password);
  return withTransaction(async (client) => {
    const result = await client.query<{ id: string }>(
      `SELECT id FROM ${table('users')} WHERE lower(email) = lower($1) LIMIT 1`,
      [input.email],
    );
    const user = result.rows[0];
    if (!user) {
      throw new UnauthorizedError('Email tidak terdaftar.');
    }

    await client.query(
      `UPDATE ${table('users')}
       SET password_hash = $1, email_verified_at = COALESCE(email_verified_at, now()), updated_at = now()
       WHERE id = $2`,
      [passwordHash, user.id],
    );

    // Revoke refresh tokens for safety
    await client.query(
      `UPDATE ${table('auth_refresh_tokens')} SET revoked_at = now()
       WHERE user_id = $1 AND revoked_at IS NULL`,
      [user.id],
    );

    return { success: true };
  });
}
