import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { UnauthorizedError } from '../common/errors';
import { requestContext } from '../database/context';
import type { AuthenticatedUser } from '../types/express';

export interface AccessTokenPayload extends jwt.JwtPayload {
  sub: string;
  tid: string;
  role: AuthenticatedUser['role'];
  jti: string;
  type: 'access';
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
    if (payload.type !== 'access' || !payload.sub || !payload.tid || !payload.role) {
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
    const user: AuthenticatedUser = {
      id: payload.sub,
      tenantId: payload.tid,
      role: payload.role,
      email: payload.email ?? '',
      displayName: payload.name ?? '',
      tokenId: payload.jti,
    };

    req.user = user;
    req.tenantId = user.tenantId;
    requestContext.setTenantId(user.tenantId);
    requestContext.setUser(user);

    // Apply RLS context before any tenant query in this request's transaction.
    await requestContext
      .db()
      .query('SELECT set_config($1, $2, false)', ['app.tenant_id', user.tenantId]);

    next();
  } catch (error) {
    next(error);
  }
};
