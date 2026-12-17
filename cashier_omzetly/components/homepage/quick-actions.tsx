import Link from "next/link";
import {
  ArrowUpRight,
  BarChart3,
  Boxes,
  ReceiptText,
  ShoppingCart,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";

const actions = [
  {
    label: "Buka kasir",
    description: "Mulai transaksi baru",
    href: "/home",
    icon: ShoppingCart,
  },
  {
    label: "Riwayat penjualan",
    description: "Cari dan periksa transaksi",
    href: "/sales",
    icon: ReceiptText,
  },
  {
    label: "Kelola stok",
    description: "Bahan dan saldo inventori",
    href: "/stock",
    icon: Boxes,
  },
  {
    label: "Laporan lengkap",
    description: "Omzet, margin, dan stok",
    href: "/reports",
    icon: BarChart3,
  },
] as const;

export function QuickActions() {
  return (
    <Card className="h-full">
      <CardHeader className="border-b border-slate-100">
        <CardTitle>Aksi cepat</CardTitle>
        <CardDescription>
          Pintasan yang paling sering dipakai setiap hari.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-2.5 pt-5">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.href}
              href={action.href}
              className="group relative flex min-h-[104px] flex-col items-start justify-between rounded-2xl border border-slate-200 bg-white p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50/40 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 active:translate-y-0"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 transition-colors group-hover:bg-brand-100">
                <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
              </span>

              <span className="mt-3 block min-w-0">
                <span className="block text-sm font-semibold leading-tight text-slate-900">
                  {action.label}
                </span>
                <span className="mt-0.5 block truncate text-[11px] leading-snug text-slate-500">
                  {action.description}
                </span>
              </span>

              <ArrowUpRight className="absolute right-3 top-3 h-3.5 w-3.5 text-slate-300 transition-colors group-hover:text-brand-500" />
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}
