import Link from "next/link";
import { BarChart3, Boxes, ReceiptText, ShoppingCart } from "lucide-react";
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
      <CardContent className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.href}
              href={action.href}
              className="flex min-h-[68px] items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition-colors duration-200 hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 active:bg-slate-100"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col justify-center">
                <span className="text-sm font-semibold leading-tight text-slate-900">
                  {action.label}
                </span>
                <span className="mt-0.5 truncate text-xs leading-snug text-slate-500">
                  {action.description}
                </span>
              </span>
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}
