// ============================================================
// nav-config.ts
// Sidebar tenant — single source of truth untuk menu + akses.
// Setiap item boleh diberi minPlan & allowedRoles. Jika tidak
// diisi, default: minPlan = "free", allowedRoles = semua role.
// Tidak ada menu yang dihapus — hanya difilter saat render.
// ============================================================

export type PlanCode = "free" | "umkm" | "advance";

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
  /** Paket minimum agar item tampil. Default: "free". */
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
        minPlan: "free",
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
        minPlan: "free",
        allowedRoles: OWNER_ADMIN_MANAGER.concat("cashier"),
      },
      {
        href: "/orders",
        label: "Pesanan",
        minPlan: "free",
        allowedRoles: OP_STAFF,
      },
      {
        href: "/sales",
        label: "Riwayat",
        minPlan: "free",
        allowedRoles: OP_STAFF.concat("viewer"),
      },
      {
        href: "/stock",
        label: "Stok",
        minPlan: "free",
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
        minPlan: "umkm",
        allowedRoles: OWNER_ADMIN_MANAGER,
      },
      {
        href: "/printer",
        label: "Printer",
        minPlan: "umkm",
        allowedRoles: OWNER_ADMIN_MANAGER.concat("cashier"),
      },
      {
        href: "/reservations",
        label: "Reservasi",
        minPlan: "umkm",
        allowedRoles: OWNER_ADMIN_MANAGER.concat("cashier"),
      },
      {
        href: "/chat",
        label: "Chat",
        minPlan: "umkm",
        allowedRoles: OWNER_ADMIN_MANAGER.concat("cashier"),
      },
    ],
  },
  {
    id: "penjualan",
    title: "Penjualan",
    items: [
      {
        href: "/modules/sales",
        label: "Penjualan",
        minPlan: "free",
        allowedRoles: OP_STAFF.concat("viewer"),
      },
      {
        href: "/modules/reports-daily",
        label: "Omzet harian",
        minPlan: "free",
        allowedRoles: OP_STAFF.concat("viewer"),
      },
      {
        href: "/modules/reports-top-products",
        label: "Produk terlaris",
        minPlan: "umkm",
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
        minPlan: "free",
        allowedRoles: ["owner", "admin", "manager", "inventory_staff"],
      },
      {
        href: "/modules/categories",
        label: "Kategori",
        minPlan: "free",
        allowedRoles: ["owner", "admin", "manager", "inventory_staff"],
      },
      {
        href: "/modules/ingredients",
        label: "Ingredient",
        minPlan: "umkm",
        allowedRoles: ["owner", "admin", "manager", "inventory_staff"],
      },
      {
        href: "/modules/recipes",
        label: "Resep",
        minPlan: "umkm",
        allowedRoles: ["owner", "admin", "manager", "inventory_staff"],
      },
      {
        href: "/modules/units",
        label: "Satuan",
        minPlan: "umkm",
        allowedRoles: ["owner", "admin", "manager", "inventory_staff"],
      },
      {
        href: "/modules/unit-conversions",
        label: "Konversi satuan",
        minPlan: "umkm",
        allowedRoles: ["owner", "admin", "manager", "inventory_staff"],
      },
      {
        href: "/modules/locations",
        label: "Lokasi",
        minPlan: "umkm",
        allowedRoles: ["owner", "admin", "manager", "inventory_staff"],
      },
      {
        href: "/modules/suppliers",
        label: "Supplier",
        minPlan: "umkm",
        allowedRoles: ["owner", "admin", "manager", "inventory_staff"],
      },
      {
        href: "/modules/branches",
        label: "Cabang",
        minPlan: "free",
        allowedRoles: OWNER_ADMIN_MANAGER,
      },
      {
        href: "/modules/inventory-balances",
        label: "Stok",
        minPlan: "umkm",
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
        minPlan: "umkm",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/goods-receipts",
        label: "Penerimaan barang",
        minPlan: "umkm",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/expenses",
        label: "Biaya",
        minPlan: "umkm",
        allowedRoles: OWNER_ADMIN_MANAGER,
      },
      {
        href: "/modules/expense-categories",
        label: "Kategori biaya",
        minPlan: "umkm",
        allowedRoles: OWNER_ADMIN_MANAGER,
      },
      {
        href: "/modules/waste-events",
        label: "Waste",
        minPlan: "umkm",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/inventory-movements",
        label: "Mutasi stok",
        minPlan: "umkm",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/inventory-balances",
        label: "Saldo stok",
        minPlan: "umkm",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/reports-low-stock",
        label: "Stok menipis",
        minPlan: "umkm",
        allowedRoles: STOCK_STAFF,
      },
    ],
  },
  {
    id: "laporan",
    title: "Laporan & insight",
    items: [
      {
        href: "/calculator",
        label: "Kalkulator",
        minPlan: "free",
        allowedRoles: OWNER_ADMIN_MANAGER,
      },
      {
        href: "/reports",
        label: "Laporan",
        minPlan: "umkm",
        allowedRoles: REPORT_READERS,
      },
      {
        href: "/modules/reports-product-margin",
        label: "Margin produk",
        minPlan: "umkm",
        allowedRoles: REPORT_READERS,
      },
      {
        href: "/modules/reports-inventory-valuation",
        label: "Valuasi stok",
        minPlan: "umkm",
        allowedRoles: REPORT_READERS,
      },
      {
        href: "/modules/forecasts-runs",
        label: "Forecast",
        minPlan: "advance",
        allowedRoles: OWNER_ADMIN_MANAGER,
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
    items: [
      {
        href: "/modules/tenants-me",
        label: "Profil usaha",
        minPlan: "free",
        allowedRoles: OWNER_ADMIN,
      },
      {
        href: "/modules/tenants-members",
        label: "Anggota",
        minPlan: "free",
        allowedRoles: OWNER_ADMIN,
      },
      {
        href: "/modules/memberships",
        label: "Keanggotaan",
        minPlan: "free",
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
  free: 1,
  umkm: 2,
  advance: 3,
};

export function hasPlanAccess(current: PlanCode, required?: PlanCode): boolean {
  if (!required) return true;
  return PLAN_RANK[current] >= PLAN_RANK[required];
}

export function hasRoleAccess(role: TenantRole, allowedRoles?: TenantRole[]): boolean {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  return allowedRoles.includes(role);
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
    .map((group) => {
      const groupMin = group.minPlan ?? "free";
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