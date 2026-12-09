import Link from "next/link";
import {
  ArrowRight,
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
    label: "Laporan lengkap",
    description: "Omzet, margin, dan stok",
    href: "/reports",
    icon: BarChart3,
  },
  {
    label: "Kelola stok",
    description: "Bahan dan saldo inventori",
    href: "/stock",
    icon: Boxes,
  },
] as const;

export function QuickActions() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Aksi cepat</CardTitle>
        <CardDescription>
          Langkah yang paling sering dipakai setiap hari.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.href}
              href={action.href}
              className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-slate-900">
                  {action.label}
                </span>
                <span className="block truncate text-xs text-slate-500">
                  {action.description}
                </span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5" />
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}
