import type { Metadata } from "next";
import { AuthShell, RegisterForm } from "@/components/auth";

export const metadata: Metadata = {
  title: "Daftar",
};

export default function RegisterPage() {
  return (
    <AuthShell>
      <RegisterForm />
    </AuthShell>
  );
}
