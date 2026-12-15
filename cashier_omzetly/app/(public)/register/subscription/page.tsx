import { redirect } from "next/navigation";

export default function RegisterSubscriptionPage() {
  // Langkah pembayaran saat registrasi dihapus. Pilih paket setelah login.
  redirect("/register" as never);
}
