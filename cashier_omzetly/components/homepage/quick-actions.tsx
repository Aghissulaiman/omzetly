import {
  ArrowRightIcon,
  ButtonLink,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PackageIcon,
  ReceiptIcon,
  TrendUpIcon,
  AlertTriangleIcon,
} from "@/components/ui";

const actions = [
  {
    label: "Catat penjualan",
    description: "Buat transaksi baru",
    href: "/modules/sales",
    icon: ReceiptIcon,
  },
  {
    label: "Kelola produk",
    description: "Harga, kategori, dan stok",
    href: "/modules/products",
    icon: PackageIcon,
  },
  {
    label: "Lihat omzet",
    description: "Laporan harian usaha",
    href: "/modules/reports-daily",
    icon: TrendUpIcon,
  },
  {
    label: "Cek stok menipis",
    description: "Ingredient yang perlu diorder",
    href: "/modules/reports-low-stock",
    icon: AlertTriangleIcon,
  },
] as const;

export function QuickActions() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Aksi cepat</CardTitle>
        <CardDescription>Langkah yang paling sering dipakai setiap hari.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <ButtonLink
              key={action.href}
              href={action.href as never}
              variant="secondary"
              className="h-auto justify-start gap-3 p-3"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-semibold text-slate-900">
                  {action.label}
                </span>
                <span className="block truncate text-xs text-slate-500">
                  {action.description}
                </span>
              </span>
              <ArrowRightIcon className="h-4 w-4 shrink-0 text-slate-400" />
            </ButtonLink>
          );
        })}
      </CardContent>
    </Card>
  );
}
