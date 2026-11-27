import { Badge, Button, ButtonLink } from "@/components/ui";
import { initials, roleLabel } from "@/lib/format";
import { readSession } from "@/lib/session";

export async function SessionMenu() {
  const session = await readSession();

  if (!session) {
    return (
      <div className="flex items-center gap-3">
        <span className="hidden text-xs text-zinc-500 sm:inline dark:text-zinc-400">
          Belum terhubung
        </span>
        <ButtonLink href="/login" size="sm">
          Masuk
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <div className="hidden text-right sm:block">
        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          {session.user.displayName}
        </p>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{session.user.tenantName}</p>
      </div>
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700 dark:bg-emerald-900 dark:text-emerald-200">
        {initials(session.user.displayName)}
      </span>
      <Badge tone="success">{roleLabel(session.user.role)}</Badge>
      <form action="/api/auth/logout" method="post">
        <Button type="submit" variant="ghost" size="sm">
          Keluar
        </Button>
      </form>
    </div>
  );
}
