// ============================================================
// nav-config.ts
// Sidebar tenant — single source of truth untuk menu + akses.
// Setiap item boleh diberi minPlan & allowedRoles. Jika tidak
// diisi, default: minPlan = "lite", allowedRoles = semua role.
// Tidak ada menu yang dihapus — hanya difilter saat render.
//
// Dua tingkat fitur:
//   lite    → paket dasar (kasir, stok sederhana, laporan inti)
//   advance → seluruh modul (resep, pembelian, traceability, dsb.)
// ============================================================

export type PlanCode = "lite" | "advance";

export type TenantRole =
  | "owner"
  | "admin"
  | "manager"
  | "cashier"
  | "inventory_staff"
  | "viewer";

export type NavItem = {
  href: string;
  label: string;
  /** Paket minimum agar item tampil. Default: "lite". */
  minPlan?: PlanCode;
  /** Role yang boleh melihat item. Default: semua role. */
  allowedRoles?: TenantRole[];
};

export type NavGroup = {
  id: string;
  title: string;
  items: NavItem[];
  /** Paket minimum level grup. Jika tidak diisi, item-level yang berlaku. */
  minPlan?: PlanCode;
  /**
   * Grup tetap dipakai untuk aturan akses (`navRequirementForPath`) tetapi
   * tidak dirender di sidebar. Dipakai untuk halaman yang sekarang dibuka
   * lewat menu profil/pengaturan.
   */
  hidden?: boolean;
};

// ------------------------------------------------------------
// Katalog menu (metadata akses per item)
// ------------------------------------------------------------

const ALL_ROLES: TenantRole[] = [
  "owner",
  "admin",
  "manager",
  "cashier",
  "inventory_staff",
  "viewer",
];

const OWNER_ADMIN: TenantRole[] = ["owner", "admin"];
const OWNER_ADMIN_MANAGER: TenantRole[] = ["owner", "admin", "manager"];
const OP_STAFF: TenantRole[] = [
  "owner",
  "admin",
  "manager",
  "cashier",
];
const STOCK_STAFF: TenantRole[] = [
  "owner",
  "admin",
  "manager",
  "inventory_staff",
];
const REPORT_READERS: TenantRole[] = ["owner", "admin", "manager", "viewer"];

export const navGroups: NavGroup[] = [
  {
    id: "utama",
    title: "Utama",
    items: [
      {
        href: "/dashboard",
        label: "Dashboard",
        minPlan: "lite",
        allowedRoles: ALL_ROLES,
      },
      {
        href: "/profile",
        label: "Profil",
        minPlan: "lite",
        allowedRoles: ALL_ROLES,
      },
    ],
  },
  {
    id: "kasir",
    title: "Kasir",
    items: [
      {
        href: "/home",
        label: "Kasir",
        minPlan: "lite",
        allowedRoles: OWNER_ADMIN_MANAGER.concat("cashier"),
      },
      {
        href: "/orders",
        label: "Pesanan",
        minPlan: "lite",
        allowedRoles: OP_STAFF,
      },
      {
        href: "/sales",
        label: "Riwayat",
        minPlan: "lite",
        allowedRoles: OP_STAFF.concat("viewer"),
      },
      {
        href: "/stock",
        label: "Stok",
        minPlan: "lite",
        allowedRoles: STOCK_STAFF.concat("cashier", "viewer"),
      },
    ],
  },
  {
    id: "toko",
    title: "Toko",
    items: [
      {
        href: "/store",
        label: "Toko",
        minPlan: "lite",
        allowedRoles: OWNER_ADMIN_MANAGER,
      },
      {
        href: "/printer",
        label: "Printer",
        minPlan: "lite",
        allowedRoles: OWNER_ADMIN_MANAGER.concat("cashier"),
      },
      {
        href: "/reservations",
        label: "Reservasi",
        minPlan: "advance",
        allowedRoles: OWNER_ADMIN_MANAGER.concat("cashier"),
      },
      {
        href: "/chat",
        label: "Chat",
        minPlan: "advance",
        allowedRoles: OWNER_ADMIN_MANAGER.concat("cashier"),
      },
    ],
  },
  {
    id: "penjualan",
    title: "Penjualan",
    minPlan: "advance",
    items: [
      {
        href: "/modules/sales",
        label: "Penjualan",
        allowedRoles: OP_STAFF.concat("viewer"),
      },
      {
        href: "/modules/reports-daily",
        label: "Omzet harian",
        allowedRoles: OP_STAFF.concat("viewer"),
      },
      {
        href: "/modules/reports-top-products",
        label: "Produk terlaris",
        allowedRoles: REPORT_READERS,
      },
    ],
  },
  {
    id: "master-data",
    title: "Master data",
    items: [
      {
        href: "/modules/products",
        label: "Produk",
        minPlan: "lite",
        allowedRoles: ["owner", "admin", "manager", "inventory_staff"],
      },
      {
        href: "/modules/categories",
        label: "Kategori",
        minPlan: "lite",
        allowedRoles: ["owner", "admin", "manager", "inventory_staff"],
      },
      {
        href: "/modules/ingredients",
        label: "Ingredient",
        minPlan: "advance",
        allowedRoles: ["owner", "admin", "manager", "inventory_staff"],
      },
      {
        href: "/modules/recipes",
        label: "Resep",
        minPlan: "advance",
        allowedRoles: ["owner", "admin", "manager", "inventory_staff"],
      },
      {
        href: "/modules/units",
        label: "Satuan",
        minPlan: "lite",
        allowedRoles: ["owner", "admin", "manager", "inventory_staff"],
      },
      {
        href: "/modules/unit-conversions",
        label: "Konversi satuan",
        minPlan: "advance",
        allowedRoles: ["owner", "admin", "manager", "inventory_staff"],
      },
      {
        href: "/modules/locations",
        label: "Lokasi",
        minPlan: "advance",
        allowedRoles: ["owner", "admin", "manager", "inventory_staff"],
      },
      {
        href: "/modules/suppliers",
        label: "Supplier",
        minPlan: "advance",
        allowedRoles: ["owner", "admin", "manager", "inventory_staff"],
      },
      {
        href: "/modules/branches",
        label: "Cabang",
        minPlan: "advance",
        allowedRoles: OWNER_ADMIN_MANAGER,
      },
      {
        href: "/modules/inventory-balances",
        label: "Stok",
        minPlan: "lite",
        allowedRoles: STOCK_STAFF,
      },
    ],
  },
  {
    id: "operasional",
    title: "Operasional",
    items: [
      {
        href: "/modules/purchase-orders",
        label: "Purchase order",
        minPlan: "advance",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/goods-receipts",
        label: "Penerimaan barang",
        minPlan: "advance",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/expenses",
        label: "Biaya",
        minPlan: "lite",
        allowedRoles: OWNER_ADMIN_MANAGER,
      },
      {
        href: "/modules/expense-categories",
        label: "Kategori biaya",
        minPlan: "lite",
        allowedRoles: OWNER_ADMIN_MANAGER,
      },
      {
        href: "/modules/waste-events",
        label: "Waste",
        minPlan: "advance",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/inventory-movements",
        label: "Mutasi stok",
        minPlan: "advance",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/inventory-balances",
        label: "Saldo stok",
        minPlan: "advance",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/reports-low-stock",
        label: "Stok menipis",
        minPlan: "lite",
        allowedRoles: STOCK_STAFF,
      },
    ],
  },
  {
    id: "laporan",
    title: "Laporan & insight",
    items: [
      {
        href: "/cash-flow",
        label: "Arus kas",
        minPlan: "lite",
        allowedRoles: REPORT_READERS,
      },
      {
        href: "/forecast",
        label: "Forecast",
        minPlan: "lite",
        allowedRoles: REPORT_READERS,
      },
      {
        href: "/reports",
        label: "Laporan",
        minPlan: "lite",
        allowedRoles: REPORT_READERS,
      },
      {
        href: "/calculator",
        label: "Kalkulator",
        minPlan: "lite",
        allowedRoles: OWNER_ADMIN_MANAGER,
      },
      {
        href: "/modules/reports-product-margin",
        label: "Margin produk",
        minPlan: "advance",
        allowedRoles: REPORT_READERS,
      },
      {
        href: "/modules/reports-inventory-valuation",
        label: "Valuasi stok",
        minPlan: "advance",
        allowedRoles: REPORT_READERS,
      },
      {
        href: "/modules/recommendations",
        label: "Rekomendasi",
        minPlan: "advance",
        allowedRoles: OWNER_ADMIN_MANAGER,
      },
      {
        href: "/modules/audit-log",
        label: "Audit log",
        minPlan: "advance",
        allowedRoles: OWNER_ADMIN,
      },
    ],
  },
  {
    id: "traceability",
    title: "Traceability",
    items: [
      {
        href: "/modules/traceability-batches",
        label: "Batch",
        minPlan: "advance",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/traceability-certifications",
        label: "Sertifikasi",
        minPlan: "advance",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/traceability-batch-ingredients",
        label: "Komposisi batch",
        minPlan: "advance",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/traceability-qr-tokens",
        label: "QR token",
        minPlan: "advance",
        allowedRoles: STOCK_STAFF,
      },
    ],
  },
  {
    id: "pengaturan",
    title: "Pengaturan",
    // Konten pengaturan sekarang dibuka dari menu profil. Grup ini tetap
    // disimpan agar aturan paket/role untuk /settings, /roles, dan modul
    // profil tenant tidak hilang.
    hidden: true,
    items: [
      {
        href: "/modules/tenants-me",
        label: "Profil usaha",
        minPlan: "lite",
        allowedRoles: OWNER_ADMIN,
      },
      {
        href: "/modules/tenants-members",
        label: "Anggota",
        minPlan: "lite",
        allowedRoles: OWNER_ADMIN,
      },
      {
        href: "/settings",
        label: "Keanggotaan",
        minPlan: "lite",
        allowedRoles: OWNER_ADMIN,
      },
      {
        href: "/roles",
        label: "Izin peran",
        minPlan: "advance",
        allowedRoles: OWNER_ADMIN,
      },
    ],
  },
];

export const PLAN_RANK: Record<PlanCode, number> = {
  lite: 1,
  advance: 2,
};

export function hasPlanAccess(current: PlanCode, required?: PlanCode): boolean {
  if (!required) return true;
  return PLAN_RANK[current] >= PLAN_RANK[required];
}

export function hasRoleAccess(role: TenantRole, allowedRoles?: TenantRole[]): boolean {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  return allowedRoles.includes(role);
}

type FlatNavItem = {
  href: string;
  minPlan: PlanCode;
  allowedRoles?: TenantRole[];
};

const flatNavItems: FlatNavItem[] = navGroups.flatMap((group) => {
  const groupMin = group.minPlan ?? "lite";
  return group.items.map((item) => ({
    href: item.href,
    minPlan: item.minPlan ?? groupMin,
    allowedRoles: item.allowedRoles,
  }));
});

/**
 * Cari aturan akses untuk sebuah path. Path yang tidak terdaftar di sidebar
 * dianggap bebas diakses (mis. /checkout, /barcode-scan).
 */
export function navRequirementForPath(
  pathname: string,
): { minPlan: PlanCode; allowedRoles?: TenantRole[] } | null {
  const matches = flatNavItems.filter(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  if (matches.length === 0) return null;

  // Path paling spesifik menang. Bila ada duplikat (mis. inventory-balances
  // muncul di Master data dan Operasional), pilih paket paling ringan agar
  // menu LITE tetap bisa membuka halaman tersebut.
  matches.sort(
    (a, b) =>
      b.href.length - a.href.length || PLAN_RANK[a.minPlan] - PLAN_RANK[b.minPlan],
  );
  return { minPlan: matches[0].minPlan, allowedRoles: matches[0].allowedRoles };
}

export function canAccessPath(
  ctx: { planCode: PlanCode; role: TenantRole },
  pathname: string,
): boolean {
  const requirement = navRequirementForPath(pathname);
  if (!requirement) return true;
  return (
    hasPlanAccess(ctx.planCode, requirement.minPlan) &&
    hasRoleAccess(ctx.role, requirement.allowedRoles)
  );
}

/**
 * Filter daftar navGroups berdasarkan paket aktif & role user.
 * - Item di atas paket → disembunyikan.
 * - Item tanpa hak role → disembunyikan.
 * - Grup yang semua itemnya tersembunyi → grup otomatis hilang.
 */
export function filterNavGroups(
  groups: NavGroup[],
  ctx: { planCode: PlanCode; role: TenantRole },
): NavGroup[] {
  return groups
    .filter((group) => !group.hidden)
    .map((group) => {
      const groupMin = group.minPlan ?? "lite";
      if (!hasPlanAccess(ctx.planCode, groupMin)) {
        return { ...group, items: [] };
      }
      const items = group.items.filter((item) => {
        const itemMin = item.minPlan ?? groupMin;
        if (!hasPlanAccess(ctx.planCode, itemMin)) return false;
        if (!hasRoleAccess(ctx.role, item.allowedRoles)) return false;
        return true;
      });
      return { ...group, items };
    })
    .filter((group) => group.items.length > 0);
}

export function isItemActive(href: string, pathname: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function isGroupActive(group: NavGroup, pathname: string): boolean {
  return group.items.some((item) => isItemActive(item.href, pathname));
}
