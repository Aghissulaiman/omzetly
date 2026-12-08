import { DashboardSkeleton } from "@/components/homepage/dashboard-skeleton";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-7xl">
      <DashboardSkeleton />
    </div>
  );
}
