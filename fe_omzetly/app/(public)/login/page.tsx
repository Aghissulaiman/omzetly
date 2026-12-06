import { AuthShell, LoginForm } from "@/components/auth";
import { getCopyrightYear } from "@/lib/copyright";

export default async function LoginPage() {
  const year = await getCopyrightYear();

  return (
    <AuthShell mode="login" year={year}>
      <LoginForm />
    </AuthShell>
  );
}
