import { Suspense } from "react";
import type { Metadata } from "next";
import { PaymentContent } from "./payment-content";

export const metadata: Metadata = {
  title: "Pembayaran",
};

export default function PaymentPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#f7f9fc]" />}>
      <PaymentContent />
    </Suspense>
  );
}
