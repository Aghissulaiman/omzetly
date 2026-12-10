import type { Metadata } from "next";
import { ResourceCreateView } from "@/components/modules/resource-create-view";
import { resourceByKey } from "@/lib/modules/registry";

type PageProps = { params: Promise<{ key: string }> };

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { key } = await params;
  const config = resourceByKey.get(key);
  return { title: config ? `Tambah ${config.label}` : "Tambah data" };
}

export default async function NewModulePage({ params }: PageProps) {
  const { key } = await params;
  return <ResourceCreateView configKey={key} />;
}
