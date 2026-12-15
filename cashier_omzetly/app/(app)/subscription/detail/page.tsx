import type { Metadata } from "next";
import { Suspense } from "react";
import { SubscriptionDetailView } from "@/components/subscription/subscription-detail-view";

export const metadata: Metadata = {
  title: "Detail Pembayaran",
};

export default function SubscriptionDetailPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Memuat detail pembayaran...</div>}>
      <SubscriptionDetailView />
    </Suspense>
  );
}
