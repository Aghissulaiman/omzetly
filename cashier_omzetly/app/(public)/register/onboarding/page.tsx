import type { Metadata } from "next";
import { AuthShell, OnboardingForm } from "@/components/auth";
import { getCopyrightYear } from "@/lib/copyright";

export const metadata: Metadata = {
  title: "Profil Usaha",
};

export default async function RegisterOnboardingPage() {
  const year = await getCopyrightYear();

  return (
    <AuthShell
      mode="register"
      year={year}
      title="Lengkapi profil usaha"
      description="Sedikit lagi, kenalkan usaha Anda ke Omzetly."
    >
      <OnboardingForm />
    </AuthShell>
  );
}
