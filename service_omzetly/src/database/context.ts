import { AsyncLocalStorage } from 'node:async_hooks';
import type { PoolClient } from 'pg';
import type { AuthenticatedUser } from '../types/express';

export interface RequestContext {
  requestId: string;
  db: PoolClient;
  tenantId?: string;
  user?: AuthenticatedUser;
}

const storage = new AsyncLocalStorage<RequestContext>();

export const requestContext = {
  run<T>(context: RequestContext, callback: () => T): T {
    return storage.run(context, callback);
  },

  get(): RequestContext {
    const context = storage.getStore();
    if (!context) throw new Error('No database request context is active');
    return context;
  },

  tryGet(): RequestContext | undefined {
    return storage.getStore();
  },

  db(): PoolClient {
    return requestContext.get().db;
  },

  tenantId(): string {
    const tenantId = requestContext.get().tenantId;
    if (!tenantId) throw new Error('No tenant is active for this request');
    return tenantId;
  },

  user(): AuthenticatedUser | undefined {
    return requestContext.get().user;
  },

  setTenantId(tenantId: string): void {
    const context = storage.getStore();
    if (context) context.tenantId = tenantId;
  },

  setUser(user: AuthenticatedUser): void {
    const context = storage.getStore();
    if (context) context.user = user;
  },
};
