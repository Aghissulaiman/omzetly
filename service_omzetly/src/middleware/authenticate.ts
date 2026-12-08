import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { ForbiddenError, UnauthorizedError } from '../common/errors';
import { requestContext } from '../database/context';
import type { AuthenticatedUser } from '../types/express';

export interface AccessTokenPayload extends jwt.JwtPayload {
  sub: string;
  tid?: string;
  role: AuthenticatedUser['role'];
  jti: string;
  type: 'access';
  scope?: 'tenant' | 'platform';
  platformRole?: string;
  email?: string;
  name?: string;
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
      issuer: 'omzetly',
      audience: 'omzetly-api',
    }) as AccessTokenPayload;
    if (payload.type !== 'access' || !payload.sub || !payload.role) {
      throw new Error('Invalid token payload');
    }
    if (payload.scope !== 'platform' && !payload.tid) {
      throw new Error('Invalid token payload');
    }
    return payload;
  } catch {
    throw new UnauthorizedError('Invalid or expired access token');
  }
}

export const authenticate: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
  if (!token) {
    next(new UnauthorizedError('Bearer token is required'));
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    const isPlatform = payload.scope === 'platform';
    const user: AuthenticatedUser = {
      id: payload.sub,
      tenantId: isPlatform ? '' : (payload.tid ?? ''),
      role: payload.role,
      email: payload.email ?? '',
      displayName: payload.name ?? '',
      tokenId: payload.jti,
      scope: isPlatform ? 'platform' : 'tenant',
      platformRole: payload.platformRole,
    };

    req.user = user;
    if (!isPlatform) {
      req.tenantId = user.tenantId;
      requestContext.setTenantId(user.tenantId);
    }
    requestContext.setUser(user);

    if (isPlatform) {
      await requestContext
        .db()
        .query('SELECT set_config($1, $2, false)', ['app.platform_admin', 'true']);
      await requestContext
        .db()
        .query('SELECT set_config($1, $2, false)', ['app.tenant_id', '']);
    } else {
      await requestContext
        .db()
        .query('SELECT set_config($1, $2, false)', ['app.platform_admin', 'false']);
      // Apply RLS context before any tenant query in this request's transaction.
      await requestContext
        .db()
        .query('SELECT set_config($1, $2, false)', ['app.tenant_id', user.tenantId]);
    }

    next();
  } catch (error) {
    next(error);
  }
};

/** Authenticates a platform token and rejects regular tenant tokens. */
export const authenticatePlatform: RequestHandler = (req, res, next) => {
  authenticate(req, res, (error?: unknown) => {
    if (error) {
      next(error);
      return;
    }
    if (req.user?.scope !== 'platform') {
      next(new ForbiddenError('Platform admin access required'));
      return;
    }
    next();
  });
};
