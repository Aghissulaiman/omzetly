import type { PoolClient } from 'pg';
import type { Role } from '../config/constants';

export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string;
  tenantId: string;
  role: Role | (string & {});
  tokenId: string;
  scope?: 'tenant' | 'platform';
  platformRole?: string;
}

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      tenantId?: string;
      user?: AuthenticatedUser;
      db?: PoolClient;
      txClient?: PoolClient;
      txState?: 'open' | 'rollback';
      validated: {
        body?: unknown;
        query?: unknown;
        params?: unknown;
      };
    }
  }
}

export {};
