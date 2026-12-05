export type NavItem = {
  href: string;
  label: string;
};

export type NavGroup = {
  id: string;
  title: string;
  items: NavItem[];
};

export const navGroups: NavGroup[] = [
  {
    id: "utama",
    title: "Kasir",
    items: [
      { href: "/home", label: "POS / Kasir" },
      { href: "/sales", label: "Riwayat penjualan" },
    ],
  },
  {
    id: "master-data",
    title: "Cek data",
    items: [
      { href: "/products", label: "Produk" },
      { href: "/stock", label: "Stok" },
      { href: "/ingredients", label: "Bahan" },
    ],
  },
];

export function isItemActive(href: string, pathname: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function isGroupActive(group: NavGroup, pathname: string): boolean {
  return group.items.some((item) => isItemActive(item.href, pathname));
}
