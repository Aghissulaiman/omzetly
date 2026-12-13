import type { Metadata } from "next";
import { ResourceEditView } from "@/components/modules/resource-edit-view";
import { resourceByKey } from "@/lib/modules/registry";

type PageProps = { params: Promise<{ key: string; id: string }> };

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { key } = await params;
  const config = resourceByKey.get(key);
  return { title: config ? `Ubah ${config.label}` : "Ubah data" };
}

export default async function EditModulePage({ params }: PageProps) {
  const { key, id } = await params;
  return <ResourceEditView configKey={key} recordId={id} />;
}
