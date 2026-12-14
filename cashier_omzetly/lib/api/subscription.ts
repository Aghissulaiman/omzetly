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
  maxPurchasesPerTenant?: number | null;
  purchasesUsed?: number;
};

export type SubscriptionPeriod = {
  invoiceId: string;
  planId: string;
  planName: string;
  amount: number;
  activatedAt: string;
  expiresAt: string;
  daysRemaining: number;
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
  periods: SubscriptionPeriod[];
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

export type PaymentHistoryItem = {
  id: string;
  orderId: string | null;
  invoiceNumber: string;
  amount: number;
  status: string;
  planName: string | null;
  periodDays: number | null;
  paidAt: string | null;
  activatedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  paymentType: string | null;
  midtransStatus: string | null;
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
