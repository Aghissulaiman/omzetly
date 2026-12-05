import type { Metadata } from "next";
import { AuthShell, LoginForm } from "@/components/auth";

export const metadata: Metadata = {
  title: "Masuk",
};

export default function LoginPage() {
  return (
    <AuthShell
      badge="Omzetly Kasir"
      title="Masuk ke kasir"
      description="Masuk untuk mencatat penjualan, melihat stok, dan memantau transaksi."
      footer={<>Gunakan akun yang sudah terdaftar oleh admin/owner.</>}
    >
      <LoginForm />
    </AuthShell>
  );
}
