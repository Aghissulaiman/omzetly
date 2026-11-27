import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardOverview } from "@/components/homepage/dashboard-overview";
import { DashboardSkeleton } from "@/components/homepage/dashboard-skeleton";
import { Hero } from "@/components/homepage/hero";

export const metadata: Metadata = {
  title: "Ringkasan Bisnis",
};

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-8">
      <Hero />
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardOverview />
      </Suspense>
    </div>
  );
}
