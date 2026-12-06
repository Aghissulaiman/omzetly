import type { Metadata } from "next";
import { AuthShell, LoginForm } from "@/components/auth";

export const metadata: Metadata = {
  title: "Masuk",
};

export default function LoginPage() {
  return (
    <AuthShell>
      <LoginForm />
    </AuthShell>
  );
}
