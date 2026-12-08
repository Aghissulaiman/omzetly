export type NavItem = {
  href: string;
  label: string;
};

export type NavGroup = {
  id: string;
  title: string;
  items: NavItem[];
};

// Returns true if any item in the group matches the current pathname (exact or prefix).
export function isItemActive(item: NavItem, pathname: string): boolean {
  // Exact match or the pathname starts with the href (for sub-paths like /modules/sales vs /modules)
  return item.href === pathname || (pathname.startsWith(item.href + '/') && pathname !== item.href);
}

// Returns true if the group contains an active item or the group id matches the pathname prefix.
export function isGroupActive(group: NavGroup, pathname: string): boolean {
  // If the group id itself is a prefix of the pathname (e.g., /accounts matches /accounts/users)
  if (pathname === group.id || pathname.startsWith(group.id + '/')) return true;
  // Otherwise check if any item is active
  return group.items.some((item) => isItemActive(item, pathname));
}

export const navGroups: NavGroup[] = [
  {
    id: "overview",
    title: "Overview & Analitik",
    items: [{ href: '/home', label: 'Ringkasan' }],
  },
  {
    id: "tickets",
    title: 'Layanan & Keluhan',
    items: [{ href: '/tickets', label: 'Daftar Tiket & Status' }],
  },
  {
    id: "accounts",
    title: 'Akun & Akses',
    items: [
      { href: '/accounts', label: 'User & Bisnis' },
      { href: '/accounts/tenants', label: 'Daftar Toko' },
    ],
  },
  {
    id: "billing",
    title: 'Langganan & Keuangan',
    items: [{ href: '/billing', label: 'Paket & Invoice' }],
  },
  {
    id: "broadcast",
    title: 'Broadcast',
    items: [{ href: '/announcements', label: 'Pengumuman Massal' }],
  },
  {
    id: "security",
    title: 'Keamanan & Audit',
    items: [{ href: '/audit', label: 'Audit Admin' }],
  },
];
