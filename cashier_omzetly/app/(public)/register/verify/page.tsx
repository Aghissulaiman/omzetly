import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell, VerifyEmailForm } from "@/components/auth";
import { getCopyrightYear } from "@/lib/copyright";

export const metadata: Metadata = {
  title: "Verifikasi Email",
};

export default async function VerifyEmailPage() {
  const year = await getCopyrightYear();

  return (
    <AuthShell
      mode="register"
      year={year}
      title="Verifikasi email"
      description="Masukkan kode OTP yang kami kirim ke email Anda."
    >
      <Suspense fallback={<div className="h-40" />}>
        <VerifyEmailForm />
      </Suspense>
    </AuthShell>
  );
}
