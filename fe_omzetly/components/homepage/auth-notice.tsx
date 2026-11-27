import { ButtonLink, Card, CardContent, ShieldCheckIcon } from "@/components/ui";

export function AuthNotice() {
  return (
    <Card className="border-emerald-200 dark:border-emerald-900">
      <CardContent className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex max-w-xl gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-200">
            <ShieldCheckIcon className="h-5 w-5" />
          </span>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-white">
              Masuk untuk melihat dashboard usaha Anda
            </h2>
            <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              Pantau omzet, transaksi, dan stok milik workspace Anda. Belum punya akun? Daftar gratis
              dalam beberapa menit.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <ButtonLink href="/register" variant="secondary">
            Daftar
          </ButtonLink>
          <ButtonLink href="/login">Masuk</ButtonLink>
        </div>
      </CardContent>
    </Card>
  );
}
