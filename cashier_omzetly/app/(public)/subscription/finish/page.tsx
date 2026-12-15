import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell, SubscriptionFinish } from "@/components/auth";
import { getCopyrightYear } from "@/lib/copyright";

export const metadata: Metadata = {
  title: "Konfirmasi Pembayaran",
};

export const instant = false;

export default async function SubscriptionFinishPage({
  searchParams,
}: {
  searchParams: Promise<{
    order_id?: string | string[] | undefined;
    return_to?: string | string[] | undefined;
  }>;
}) {
  const year = await getCopyrightYear();
  const { order_id, return_to } = await searchParams;

  return (
    <AuthShell
      mode="login"
      year={year}
      title="Konfirmasi pembayaran"
      description="Kami sedang memeriksa status langganan Anda."
    >
      <Suspense fallback={<div className="h-40" />}>
        <SubscriptionFinish orderId={order_id} returnTo={return_to} />
      </Suspense>
    </AuthShell>
  );
}
