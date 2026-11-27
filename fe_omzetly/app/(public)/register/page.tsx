import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, RegisterForm } from "@/components/auth";

export const metadata: Metadata = {
  title: "Daftar",
};

export default function RegisterPage() {
  return (
    <AuthShell
      badge="Mulai sekarang"
      title="Buat akun usaha"
      description="Workspace dan cabang utama akan otomatis dibuat."
      footer={
        <>
          Sudah punya akun?{" "}
          <Link href="/login" className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400">
            Masuk
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
