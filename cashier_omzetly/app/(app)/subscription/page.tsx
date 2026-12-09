import type { Metadata } from "next";
import { SubscriptionView } from "@/components/subscription";

export const metadata: Metadata = {
  title: "Langganan",
};

export default function SubscriptionPage() {
  return <SubscriptionView />;
}
