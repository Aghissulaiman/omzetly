import type { ReactNode } from "react";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, LayersIcon, ShieldCheckIcon } from "@/components/ui";

export function AuthShell({
  badge,
  title,
  description,
  children,
  footer,
}: {
  badge: string;
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <main className="flex min-h-screen flex-col bg-zinc-50 dark:bg-black">
      <div className="flex items-center gap-2 px-6 py-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
          <LayersIcon className="h-5 w-5" />
        </span>
        <span className="text-base font-bold tracking-tight text-zinc-950 dark:text-white">
          Omzetly
        </span>
      </div>

      <div className="flex flex-1 items-center justify-center px-4 pb-12">
        <Card className="w-full max-w-md">
          <CardHeader>
            <Badge tone="success" className="w-fit gap-1.5">
              <ShieldCheckIcon className="h-3.5 w-3.5" />
              {badge}
            </Badge>
            <CardTitle className="mt-3 text-2xl">{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            {children}
            <div className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
              {footer}
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
