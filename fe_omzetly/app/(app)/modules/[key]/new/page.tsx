import { redirect } from "next/navigation";

type PageProps = { params: Promise<{ key: string }> };

export default async function ModuleNewPage({ params }: PageProps) {
  const { key } = await params;
  redirect(`/modules/${key}?create=1`);
}
