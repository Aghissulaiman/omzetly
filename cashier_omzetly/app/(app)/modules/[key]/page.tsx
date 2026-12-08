import type { Metadata } from "next";
import { Suspense } from "react";
import { ModuleLoader } from "@/components/modules/module-loader";
import { ModuleSkeleton } from "@/components/modules/module-skeleton";
import { resourceByKey, resources } from "@/lib/modules/generated";

type PageProps = { params: Promise<{ key: string }> };

export function generateStaticParams() {
  return resources.map((resource) => ({ key: resource.key }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { key } = await params;
  const config = resourceByKey.get(key);
  return { title: config?.label ?? "Modul" };
}

export default function ModulePage({ params }: PageProps) {
  return (
    <Suspense fallback={<ModuleSkeleton />}>
      <ModuleLoader params={params} />
    </Suspense>
  );
}
