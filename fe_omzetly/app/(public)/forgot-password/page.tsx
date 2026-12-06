import { ForgotPasswordForm } from "@/components/auth";
import { getCopyrightYear } from "@/lib/copyright";

export default async function ForgotPasswordPage() {
  const year = await getCopyrightYear();

  return <ForgotPasswordForm year={year} />;
}
