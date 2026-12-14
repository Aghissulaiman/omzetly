export type AdminRole =
  | "superadmin"
  | "admin"
  | "support"
  | "finance"
  | "viewer";

export type NavItem = {
  href: string;
  label: string;
  allowedRoles?: AdminRole[];
};

export type NavGroup = {
  id: string;
  title: string;
  items: NavItem[];
  hidden?: boolean;
};

const ALL_ADMINS: AdminRole[] = ["superadmin", "admin", "support", "finance", "viewer"];
const OPS: AdminRole[] = ["superadmin", "admin", "support"];
const FINANCE: AdminRole[] = ["superadmin", "admin", "finance"];
const ADMIN_ONLY: AdminRole[] = ["superadmin", "admin"];

// Returns true if any item in the group matches the current pathname (exact or prefix).
export function isItemActive(item: NavItem, pathname: string): boolean {
  return item.href === pathname || (pathname.startsWith(item.href + "/") && pathname !== item.href);
}

// Returns true if the group contains an active item or the group id matches the pathname prefix.
export function isGroupActive(group: NavGroup, pathname: string): boolean {
  if (pathname === group.id || pathname.startsWith(group.id + "/")) return true;
  return group.items.some((item) => isItemActive(item, pathname));
}

export const navGroups: NavGroup[] = [
  {
    id: "overview",
    title: "Overview",
    items: [{ href: "/home", label: "Dashboard", allowedRoles: ALL_ADMINS }],
  },
  {
    id: "tickets",
    title: "Support",
    items: [{ href: "/tickets", label: "Tiket", allowedRoles: OPS.concat("viewer") }],
  },
  {
    id: "accounts",
    title: "Akun",
    items: [
      { href: "/accounts", label: "Pengguna", allowedRoles: ADMIN_ONLY.concat("support", "viewer") },
      { href: "/accounts/tenants", label: "Tenant", allowedRoles: ADMIN_ONLY.concat("support", "viewer") },
      { href: "/roles", label: "Peran", allowedRoles: ADMIN_ONLY },
    ],
  },
  {
    id: "billing",
    title: "Billing",
    items: [
      { href: "/billing", label: "Paket & Invoice", allowedRoles: FINANCE.concat("viewer") },
      { href: "/billing/subscriptions", label: "Masa Aktif Langganan", allowedRoles: FINANCE.concat("viewer") },
      { href: "/billing/omzet", label: "Omzet Pengguna", allowedRoles: FINANCE.concat("viewer") },
    ],
  },
  {
    id: "broadcast",
    title: "Broadcast",
    items: [{ href: "/announcements", label: "Pengumuman", allowedRoles: ADMIN_ONLY.concat("support") }],
  },
  {
    id: "security",
    title: "Keamanan",
    items: [
      { href: "/audit", label: "Audit Log", allowedRoles: ADMIN_ONLY.concat("viewer") },
      { href: "/settings", label: "Pengaturan", allowedRoles: ADMIN_ONLY },
    ],
  },
];

export function hasRoleAccess(role: AdminRole, allowedRoles?: AdminRole[]): boolean {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  return allowedRoles.includes(role);
}

type FlatNavItem = { href: string; allowedRoles?: AdminRole[] };
const flatNavItems: FlatNavItem[] = navGroups.flatMap((group) =>
  group.items.map((item) => ({ href: item.href, allowedRoles: item.allowedRoles })),
);

export function navRequirementForPath(pathname: string): { allowedRoles?: AdminRole[] } | null {
  const matches = flatNavItems.filter(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  if (matches.length === 0) return null;
  matches.sort((a, b) => b.href.length - a.href.length);
  return { allowedRoles: matches[0].allowedRoles };
}

export function canAccessPath(role: AdminRole, pathname: string): boolean {
  const requirement = navRequirementForPath(pathname);
  if (!requirement) return true;
  return hasRoleAccess(role, requirement.allowedRoles);
}

export function filterNavGroups(groups: NavGroup[], role: AdminRole): NavGroup[] {
  return groups
    .filter((group) => !group.hidden)
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => hasRoleAccess(role, item.allowedRoles)),
    }))
    .filter((group) => group.items.length > 0);
}

export function toAdminRole(value?: string | null): AdminRole {
  const v = (value ?? "").toLowerCase();
  if (v === "superadmin" || v === "super_admin" || v === "platform_admin") return "superadmin";
  if (v === "admin" || v === "owner") return "admin";
  if (v === "support" || v === "cs") return "support";
  if (v === "finance" || v === "billing") return "finance";
  if (v === "viewer" || v === "auditor") return "viewer";
  // Default to admin for existing platform sessions to avoid locking current users out.
  return "admin";
}
