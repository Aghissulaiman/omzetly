import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import type { PlanCode, TenantRole } from "@/components/layout/nav-config";
import { BackendApiError, backendRequest } from "@/lib/api/client";
import type { CurrentSubscription } from "@/lib/api/subscription";
import { readSession } from "@/lib/session";
import { SubscriptionGate } from "@/components/subscription/subscription-gate";

export const instant = false;

const TENANT_ROLES: TenantRole[] = [
  "owner",
  "admin",
  "manager",
  "cashier",
  "inventory_staff",
  "viewer",
];

function toTenantRole(value: string): TenantRole {
  return TENANT_ROLES.includes(value as TenantRole)
    ? (value as TenantRole)
    : "viewer";
}

export default async function ApplicationLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await readSession();

  if (!session) {
    redirect("/login");
  }

  if (session.user.onboardingCompleted === false) {
    redirect("/register/onboarding");
  }

  let subscriptionActive = true;
  let subscriptionFeatures: string[] = [];
  try {
    const subscription = await backendRequest<CurrentSubscription>(
      "/subscriptions/current",
      { token: session.accessToken },
    );
    subscriptionActive = subscription.active;
    subscriptionFeatures = Array.isArray(subscription.plan?.features)
      ? subscription.plan.features
      : [];
  } catch (error) {
    if (error instanceof BackendApiError && error.status === 401) {
      // Token expired/invalid: clear stale cookie to avoid login<->home redirect loop.
      redirect("/api/auth/logout?next=/login");
    }
    // Transient backend failures should not trap an otherwise valid session.
    // The subscription page performs the same check when it loads.
  }

  // Feature access follows the active subscription's plan. Keep LITE as the safe
  // fallback so a transient backend error never unlocks ADVANCE menus.
  let planCode: PlanCode = "lite";
  let features: string[] = subscriptionFeatures;
  try {
    const access = await backendRequest<{
      planTier?: string | null;
      features?: string[] | null;
    }>("/tenants/me/features", { token: session.accessToken });
    planCode = access.planTier === "advance" ? "advance" : "lite";
    if (Array.isArray(access.features) && access.features.length > 0) {
      features = access.features;
    }
  } catch {
    // Keep the LITE fallback; settings and the sidebar will reconcile later.
  }

  return (
    <AppShell
      planCode={planCode}
      role={toTenantRole(session.user.role)}
      features={features}
    >
      {children}
      {!subscriptionActive ? <SubscriptionGate /> : null}
    </AppShell>
  );
}
