import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell, LoginForm } from "@/components/auth";
import { getCopyrightYear } from "@/lib/copyright";

export const metadata: Metadata = {
  title: "Masuk",
};

export default async function LoginPage() {
  const year = await getCopyrightYear();

  return (
    <AuthShell mode="login" year={year}>
      <Suspense fallback={<div className="h-40" />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
