import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell, RegisterForm } from "@/components/auth";
import { getCopyrightYear } from "@/lib/copyright";

export const metadata: Metadata = {
  title: "Daftar",
};

export default async function RegisterPage() {
  const year = await getCopyrightYear();

  return (
    <AuthShell mode="register" year={year}>
      <Suspense fallback={<div className="h-40" />}>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}
