import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { BackendApiError, backendRequest } from "@/lib/api/client";
import type { CurrentSubscription } from "@/lib/api/subscription";
import { readSession } from "@/lib/session";

export const instant = false;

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
  try {
    const subscription = await backendRequest<CurrentSubscription>(
      "/subscriptions/current",
      { token: session.accessToken },
    );
    subscriptionActive = subscription.active;
  } catch (error) {
    if (error instanceof BackendApiError && error.status === 401) {
      // Token expired/invalid: clear stale cookie to avoid login<->home redirect loop.
      redirect("/api/auth/logout?next=/login");
    }
    // Transient backend failures should not trap an otherwise valid session.
    // The subscription page performs the same check when it loads.
  }

  if (!subscriptionActive) {
    redirect("/register/subscription");
  }

  return <AppShell>{children}</AppShell>;
}
