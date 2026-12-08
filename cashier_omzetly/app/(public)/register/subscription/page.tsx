import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell, SubscriptionForm } from "@/components/auth";
import { getCopyrightYear } from "@/lib/copyright";

export const metadata: Metadata = {
  title: "Pilih Paket Langganan",
};

export default async function RegisterSubscriptionPage() {
  const year = await getCopyrightYear();

  return (
    <AuthShell
      mode="register"
      year={year}
      title="Pilih paket langganan"
      description="Aktifkan langganan untuk mulai menggunakan kasir Omzetly."
    >
      <Suspense fallback={<div className="h-40" />}>
        <SubscriptionForm />
      </Suspense>
    </AuthShell>
  );
}
