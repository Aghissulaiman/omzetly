import type { Metadata } from "next";
import { RolesSection } from "@/components/settings/roles-section";

export const metadata: Metadata = {
  title: "Izin Peran",
};

export default function RolesPage() {
  return <RolesSection />;
}
