import type { Metadata } from "next";
import { SubscriptionHistoryView } from "@/components/subscription";

export const metadata: Metadata = {
  title: "Riwayat Pembayaran",
};

export default function SubscriptionHistoryPage() {
  return <SubscriptionHistoryView />;
}
