import { Badge, Button, ButtonLink } from "@/components/ui";
import { initials, roleLabel } from "@/lib/format";
import { readSession } from "@/lib/session";

export async function SessionMenu() {
  const session = await readSession();

  if (!session) {
    return (
      <div className="flex items-center gap-3">
        <span className="hidden text-xs text-slate-500 sm:inline">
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
        <p className="text-sm font-semibold text-slate-900">
          {session.user.displayName}
        </p>
        <p className="text-xs text-slate-500">{session.user.tenantName}</p>
      </div>
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
        {initials(session.user.displayName)}
      </span>
      <Badge tone="success" className="hidden sm:inline-flex">
        {roleLabel(session.user.role)}
      </Badge>
      <form action="/api/auth/logout" method="post">
        <Button type="submit" variant="ghost" size="sm">
          Keluar
        </Button>
      </form>
    </div>
  );
}
