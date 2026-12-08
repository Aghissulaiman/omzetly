import {
  AlertTriangleIcon,
  PackageIcon,
  ReceiptIcon,
  TrendUpIcon,
} from "@/components/ui";
import type { DashboardData } from "@/lib/api/types";
import { formatCurrency, formatNumber } from "@/lib/format";
import { StatCard } from "./stat-card";

export function StatGrid({ data }: { data: DashboardData }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Omzet 7 hari"
        value={formatCurrency(data.totals.netSales)}
        hint={`Kotor ${formatCurrency(data.totals.grossSales)}`}
        icon={<TrendUpIcon className="h-5 w-5" />}
      />
      <StatCard
        label="Transaksi"
        value={formatNumber(data.totals.transactions)}
        hint={`${formatNumber(data.totals.salesCount)} penjualan tercatat`}
        tone="soft"
        icon={<ReceiptIcon className="h-5 w-5" />}
      />
      <StatCard
        label="Produk aktif"
        value={formatNumber(data.totals.productCount)}
        hint={`Potensi waste ${formatCurrency(data.totals.wasteLoss)}`}
        tone="violet"
        icon={<PackageIcon className="h-5 w-5" />}
      />
      <StatCard
        label="Stok menipis"
        value={formatNumber(data.totals.lowStockCount)}
        hint="Ingredient di bawah reorder point"
        tone="amber"
        icon={<AlertTriangleIcon className="h-5 w-5" />}
      />
    </div>
  );
}
