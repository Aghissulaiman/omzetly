import { redirect } from "next/navigation";

export default function RegisterPage() {
  // Self-register tidak dipakai pada console admin. Akses akun admin dikelola internal.
  redirect("/login");
}

