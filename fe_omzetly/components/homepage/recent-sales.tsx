import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ReceiptIcon,
} from "@/components/ui";
import type { SaleRow } from "@/lib/api/types";
import { channelLabel, formatCurrency, formatDateTime, statusLabel } from "@/lib/format";

function statusTone(status: string) {
  if (status === "completed") return "success" as const;
  if (status === "voided" || status === "refunded") return "danger" as const;
  return "warning" as const;
}

export function RecentSales({ rows }: { rows: SaleRow[] }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Penjualan terbaru</CardTitle>
        <CardDescription>5 transaksi terakhir dari endpoint /sales.</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <EmptyState
            title="Belum ada transaksi"
            description="Penjualan yang dibuat lewat API akan tampil di sini."
            icon={<ReceiptIcon className="h-6 w-6" />}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase tracking-wider text-slate-500">
                  <th className="pb-2 font-medium">No. Struk</th>
                  <th className="pb-2 font-medium">Waktu</th>
                  <th className="pb-2 font-medium">Kanal</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="py-3 font-medium text-slate-900">
                      {row.receipt_number}
                    </td>
                    <td className="py-3 text-slate-500">
                      {formatDateTime(row.sold_at)}
                    </td>
                    <td className="py-3">
                      <Badge tone="neutral">{channelLabel(row.channel)}</Badge>
                    </td>
                    <td className="py-3">
                      <Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>
                    </td>
                    <td className="py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(row.total_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
