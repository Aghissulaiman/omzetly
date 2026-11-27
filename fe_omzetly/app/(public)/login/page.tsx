import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, LoginForm } from "@/components/auth";

export const metadata: Metadata = {
  title: "Masuk",
};

export default function LoginPage() {
  return (
    <AuthShell
      badge="Selamat datang kembali"
      title="Masuk ke Omzetly"
      description="Kelola penjualan, stok, dan laporan usaha Anda."
      footer={
        <>
          Belum punya akun?{" "}
          <Link href="/register" className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400">
            Daftar gratis
          </Link>
        </>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
