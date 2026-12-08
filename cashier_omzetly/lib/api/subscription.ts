import type { ApiEnvelope } from "./types";
import { readApiErrorMessage } from "./error";

export type SubscriptionPlan = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceMonthly: number;
  durationDays: number;
  features: string[];
  isActive: boolean;
  isFeatured: boolean;
  sortOrder: number;
};

export type CurrentSubscription = {
  active: boolean;
  status: string;
  plan: SubscriptionPlan | null;
  startedAt: string | null;
  currentPeriodEnd: string | null;
  daysRemaining: number | null;
  orderId: string | null;
  redirectUrl: string | null;
  pending: boolean;
  priceAmount: number | null;
  periodDays: number | null;
};

export type CheckoutResult = {
  active: boolean;
  free?: boolean;
  orderId?: string | null;
  redirectUrl?: string | null;
  token?: string | null;
  amount?: number | null;
  plan?: SubscriptionPlan | null;
  subscription?: CurrentSubscription;
};

export type CancelCheckoutResult = {
  success: boolean;
  cancelled: boolean;
  active: boolean;
  message?: string;
};

export class SubscriptionApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "SubscriptionApiError";
  }
}

export async function subscriptionApi<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.body !== undefined
        ? { "Content-Type": "application/json" }
        : {}),
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const payload = (await response
    .json()
    .catch(() => null)) as ApiEnvelope<T> | null;

  if (!response.ok || !payload?.success) {
    throw new SubscriptionApiError(
      readApiErrorMessage(payload, `Request gagal (${response.status})`),
      response.status,
    );
  }

  return payload.data;
}
