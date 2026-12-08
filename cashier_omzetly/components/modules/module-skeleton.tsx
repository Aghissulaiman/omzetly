import { Card, CardContent, Skeleton } from "@/components/ui";

export function ModuleSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuat modul">
      <div className="space-y-3">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80" />
      </div>
      <Card>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Skeleton className="h-11 w-64" />
            <Skeleton className="h-11 w-24" />
          </div>
          {[0, 1, 2, 3, 4].map((item) => (
            <Skeleton key={item} className="h-12 w-full" />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
