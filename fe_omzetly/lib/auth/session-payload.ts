import type { Session } from "@/lib/session";

type AuthPayload = Omit<Session, "user" | "tenants"> & {
  user: Omit<Session["user"], "tenantId" | "tenantName"> & {
    tenantId?: string;
    tenantName?: string;
  };
  scope?: "tenant" | "platform";
  tenant?: { id: string; name: string };
  tenants?: Session["tenants"];
};

export function toSession(payload: AuthPayload): Session {
  const firstTenant = payload.tenants?.[0];
  return {
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
    expiresIn: payload.expiresIn,
    user: {
      ...payload.user,
      tenantId:
        payload.user.tenantId ?? payload.tenant?.id ?? firstTenant?.tenantId ?? "",
      tenantName:
        payload.user.tenantName ?? payload.tenant?.name ?? firstTenant?.tenantName ?? "Workspace",
      scope: payload.scope ?? payload.user.scope,
    },
    tenants: payload.tenants ?? [],
  };
}
