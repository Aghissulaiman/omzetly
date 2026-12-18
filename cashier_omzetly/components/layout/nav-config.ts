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
const OP_STAFF: TenantRole[] = ["owner", "admin", "manager", "cashier"];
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
    ],
  },
  {
    id: "kasir",
    title: "Kasir & Pesanan",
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
        href: "/reservations",
        label: "Reservasi",
        minPlan: "advance",
        allowedRoles: OP_STAFF,
      },
      {
        href: "/sales",
        label: "Riwayat Penjualan",
        minPlan: "lite",
        allowedRoles: OP_STAFF.concat("viewer"),
      },
      {
        href: "/stock",
        label: "Cek Stok Cepat",
        minPlan: "lite",
        allowedRoles: STOCK_STAFF.concat("cashier", "viewer"),
      },
    ],
  },
  {
    id: "operasional",
    title: "Operasional & Inventori",
    items: [
      {
        href: "/modules/goods-receipts",
        label: "Penerimaan barang",
        minPlan: "advance",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/purchase-orders",
        label: "Purchase order",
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
        href: "/modules/inventory-movements",
        label: "Mutasi stok",
        minPlan: "advance",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/waste-events",
        label: "Waste",
        minPlan: "advance",
        allowedRoles: STOCK_STAFF,
      },
    ],
  },
  {
    id: "master-data",
    title: "Master Data",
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
        href: "/modules/recipes",
        label: "Resep",
        minPlan: "advance",
        allowedRoles: ["owner", "admin", "manager", "inventory_staff"],
      },
      {
        href: "/modules/ingredients",
        label: "Bahan",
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
        href: "/modules/suppliers",
        label: "Supplier",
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
        href: "/modules/branches",
        label: "Cabang",
        minPlan: "advance",
        allowedRoles: OWNER_ADMIN_MANAGER,
      },
      // Dipindahkan dari "Operasional & Inventori" ke sini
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
    title: "Laporan & Analitik",
    items: [
      {
        href: "/reports",
        label: "Laporan Utama",
        minPlan: "lite",
        allowedRoles: REPORT_READERS,
      },
      {
        href: "/modules/reports-daily",
        label: "Omzet harian",
        minPlan: "advance",
        allowedRoles: OP_STAFF.concat("viewer"),
      },
      {
        href: "/modules/reports-top-products",
        label: "Produk terlaris",
        minPlan: "advance",
        allowedRoles: REPORT_READERS,
      },
      {
        href: "/modules/sales",
        label: "Detail Penjualan",
        minPlan: "advance",
        allowedRoles: OP_STAFF.concat("viewer"),
      },
      {
        href: "/modules/reports-product-margin",
        label: "Keuntungan per produk",
        minPlan: "advance",
        allowedRoles: REPORT_READERS,
      },
      {
        href: "/modules/reports-inventory-valuation",
        label: "Nilai stok barang",
        minPlan: "advance",
        allowedRoles: REPORT_READERS,
      },
      {
        href: "/cash-flow",
        label: "Arus kas",
        minPlan: "lite",
        allowedRoles: REPORT_READERS,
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
        href: "/forecast",
        label: "Perkiraan penjualan",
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
        href: "/modules/recommendations",
        label: "Saran untuk toko",
        minPlan: "advance",
        allowedRoles: OWNER_ADMIN_MANAGER,
      },
      {
        href: "/modules/audit-log",
        label: "Catatan aktivitas",
        minPlan: "advance",
        allowedRoles: OWNER_ADMIN,
      },
    ],
  },
  {
    id: "traceability",
    title: "Riwayat bahan",
    items: [
      {
        href: "/modules/traceability-batches",
        label: "Daftar bahan",
        minPlan: "advance",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/traceability-certifications",
        label: "Sertifikat bahan",
        minPlan: "advance",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/traceability-batch-ingredients",
        label: "Isi bahan per batch",
        minPlan: "advance",
        allowedRoles: STOCK_STAFF,
      },
      {
        href: "/modules/traceability-qr-tokens",
        label: "Kode pindai bahan",
        minPlan: "advance",
        allowedRoles: STOCK_STAFF,
      },
    ],
  },
  {
    id: "toko",
    title: "Toko & akun",
    items: [
      {
        href: "/store",
        label: "Profil toko",
        minPlan: "lite",
        allowedRoles: OWNER_ADMIN_MANAGER,
      },
      {
        href: "/printer",
        label: "Pengaturan printer",
        minPlan: "lite",
        allowedRoles: OWNER_ADMIN_MANAGER.concat("cashier"),
      },
      {
        href: "/chat",
        label: "Pesan antar staf",
        minPlan: "advance",
        allowedRoles: OWNER_ADMIN_MANAGER.concat("cashier"),
      },
      {
        href: "/subscription",
        label: "Keanggotaan",
        minPlan: "lite",
        allowedRoles: ALL_ROLES,
      },
    ],
  },
  {
    id: "pengaturan",
    title: "Pengaturan",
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
        href: "/roles",
        label: "Atur akses peran",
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

export function hasRoleAccess(
  role: TenantRole,
  allowedRoles?: TenantRole[],
): boolean {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  return allowedRoles.includes(role);
}

type FlatNavItem = {
  href: string;
  label: string;
  minPlan: PlanCode;
  allowedRoles?: TenantRole[];
};

const flatNavItems: FlatNavItem[] = navGroups.flatMap((group) => {
  const groupMin = group.minPlan ?? "lite";
  return group.items.map((item) => ({
    href: item.href,
    label: item.label,
    minPlan: item.minPlan ?? groupMin,
    allowedRoles: item.allowedRoles,
  }));
});

/**
 * Label fitur yang dikenal (sama dengan katalog di admin paket).
 * Dipakai untuk gating berbasis isi paket langganan.
 */
export const KNOWN_FEATURE_LABELS = new Set([
  ...navGroups.flatMap((group) => group.items.map((item) => item.label)),
  "Paket langganan",
]);

/**
 * Apakah daftar fitur paket memakai label menu yang dikenal. Paket lama yang
 * hanya berisi bullet marketing (mis. Free) tidak dianggap feature-managed,
 * sehingga fallback ke tier lite/advance.
 */
export function hasFeatureCatalog(features?: string[] | null): boolean {
  if (!features || features.length === 0) return false;
  return features.some((feature) => KNOWN_FEATURE_LABELS.has(feature));
}

/**
 * Menu sistem yang tidak boleh terkunci oleh daftar fitur paket yang belum
 * lengkap. Ini menjaga pengguna tetap bisa mengelola toko, printer, dan akun.
 */
const ALWAYS_ALLOWED_FEATURES = new Set([
  "Dashboard",
  "Profil Toko",
  "Printer",
  "Profil usaha",
  "Anggota",
  "Keanggotaan",
  "Notifikasi",
  "Pusat Bantuan",
]);

const FEATURE_LABEL_ALIASES: Record<string, string> = {
  "Margin produk": "Keuntungan per produk",
  "Valuasi stok": "Nilai stok barang",
  "Rekomendasi": "Saran untuk toko",
  "Audit log": "Catatan aktivitas",
  Forecast: "Perkiraan penjualan",
  Batch: "Daftar bahan",
  Sertifikasi: "Sertifikat bahan",
  "Komposisi batch": "Isi bahan per batch",
  "QR token": "Kode pindai bahan",
  "Izin peran": "Atur akses peran",
};

export function hasFeatureAccess(
  features: string[] | null | undefined,
  label?: string,
): boolean {
  if (!hasFeatureCatalog(features)) return true;
  if (!label) return true;
  if (ALWAYS_ALLOWED_FEATURES.has(label)) return true;
  const list = features!;
  if (list.includes(label)) return true;
  const alias = FEATURE_LABEL_ALIASES[label];
  if (alias && list.includes(alias)) return true;
  for (const [oldLabel, newLabel] of Object.entries(FEATURE_LABEL_ALIASES)) {
    if (newLabel === label && list.includes(oldLabel)) return true;
  }
  return false;
}

/**
 * Cari aturan akses untuk sebuah path. Path yang tidak terdaftar di sidebar
 * dianggap bebas diakses (mis. /checkout, /barcode-scan).
 */
export function navRequirementForPath(
  pathname: string,
): { minPlan: PlanCode; allowedRoles?: TenantRole[]; feature: string } | null {
  const matches = flatNavItems.filter(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  if (matches.length === 0) return null;

  matches.sort(
    (a, b) =>
      b.href.length - a.href.length ||
      PLAN_RANK[a.minPlan] - PLAN_RANK[b.minPlan],
  );
  const match = matches[0];
  return {
    minPlan: match.minPlan,
    allowedRoles: match.allowedRoles,
    feature: match.label,
  };
}

export function canAccessPath(
  ctx: { planCode: PlanCode; role: TenantRole; features?: string[] | null },
  pathname: string,
): boolean {
  const requirement = navRequirementForPath(pathname);
  if (!requirement) return true;

  // Dashboard, Settings, and Notifications must always be reachable.
  if (
    pathname === "/dashboard" ||
    pathname === "/settings" ||
    pathname.startsWith("/settings/") ||
    pathname === "/subscription" ||
    pathname.startsWith("/subscription/") ||
    pathname === "/notifications" ||
    pathname.startsWith("/notifications/")
  ) {
    return hasRoleAccess(ctx.role, requirement.allowedRoles);
  }

  const featureManaged = hasFeatureCatalog(ctx.features);
  const planOk = featureManaged
    ? hasFeatureAccess(ctx.features, requirement.feature)
    : hasPlanAccess(ctx.planCode, requirement.minPlan);

  return planOk && hasRoleAccess(ctx.role, requirement.allowedRoles);
}

/**
 * Filter daftar navGroups berdasarkan paket aktif & role user.
 * - Jika paket punya daftar fitur menu, akses mengikuti fitur tersebut.
 * - Jika tidak, fallback ke perbandingan tier lite/advance.
 * - Item tanpa hak role → disembunyikan.
 * - Grup yang semua itemnya tersembunyi → grup otomatis hilang.
 */
export function filterNavGroups(
  groups: NavGroup[],
  ctx: { planCode: PlanCode; role: TenantRole; features?: string[] | null },
): NavGroup[] {
  const featureManaged = hasFeatureCatalog(ctx.features);

  return groups
    .filter((group) => !group.hidden)
    .map((group) => {
      const groupMin = group.minPlan ?? "lite";
      if (!featureManaged && !hasPlanAccess(ctx.planCode, groupMin)) {
        return { ...group, items: [] };
      }
      const items = group.items.filter((item) => {
        const itemMin = item.minPlan ?? groupMin;
        if (featureManaged) {
          if (!hasFeatureAccess(ctx.features, item.label)) return false;
        } else if (!hasPlanAccess(ctx.planCode, itemMin)) {
          return false;
        }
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
