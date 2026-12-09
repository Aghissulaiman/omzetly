import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell, SubscriptionFinish } from "@/components/auth";
import { getCopyrightYear } from "@/lib/copyright";

export const metadata: Metadata = {
  title: "Konfirmasi Pembayaran",
};

// This route reads `searchParams` to resume a Midtrans checkout, so it cannot
// be prerendered as a static shell.
export const instant = false;

export default async function RegisterSubscriptionFinishPage({
  searchParams,
}: {
  searchParams: Promise<{ order_id?: string | string[] | undefined }>;
}) {
  const year = await getCopyrightYear();
  const { order_id } = await searchParams;

  return (
    <AuthShell
      mode="register"
      year={year}
      title="Konfirmasi pembayaran"
      description="Kami sedang memeriksa status langganan Anda."
    >
      <Suspense fallback={<div className="h-40" />}>
        <SubscriptionFinish orderId={order_id} />
      </Suspense>
    </AuthShell>
  );
}
