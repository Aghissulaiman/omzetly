import type { ResourceColumn, ResourceConfig, ResourceField } from "./types";

/** ------------------------------------------------------------------
 *  DUMMY DATA LAYER
 *  Semua data di file ini hanya untuk tampilan. Tidak ada fetch di sini.
 *  Saat tahap integrasi, ganti `getRows()` dengan hasil `lib/api`.
 *  ------------------------------------------------------------------ */

export type DummyOption = {
  value: string;
  label: string;
  hint?: string;
  meta?: Record<string, string | number>;
};

export type DummyRow = Record<string, unknown>;

/* ------------------------------------------------------------------ */
/* Relasi dummy — dipakai oleh picker form, tabel, dan detail view.    */
/* ------------------------------------------------------------------ */

export const relationOptions: Record<string, DummyOption[]> = {
  "/tenant-users": [
    { value: "usr-ayu", label: "Ayu Lestari", hint: "owner · ayu@omzetly.id", meta: { role: "owner" } },
    { value: "usr-bima", label: "Bima Pratama", hint: "manager · bima@omzetly.id", meta: { role: "manager" } },
    { value: "usr-citra", label: "Citra Dewi", hint: "cashier · citra@omzetly.id", meta: { role: "cashier" } },
    { value: "usr-dewi", label: "Dewi Anggraini", hint: "inventory_staff · dewi@omzetly.id", meta: { role: "inventory_staff" } },
    { value: "usr-fajar", label: "Fajar Nugroho", hint: "viewer · fajar@omzetly.id", meta: { role: "viewer" } },
  ],
  "/branches": [
    { value: "br-senayan", label: "Omzetly Coffee Senayan", hint: "BR-001 · Jakarta Selatan", meta: { code: "BR-001" } },
    { value: "br-bandung", label: "Omzetly Coffee Bandung", hint: "BR-002 · Bandung", meta: { code: "BR-002" } },
    { value: "br-surabaya", label: "Omzetly Coffee Surabaya", hint: "BR-003 · Surabaya", meta: { code: "BR-003" } },
  ],
  "/units": [
    { value: "unit-g", label: "Gram", hint: "g · massa", meta: { symbol: "g" } },
    { value: "unit-kg", label: "Kilogram", hint: "kg · massa", meta: { symbol: "kg" } },
    { value: "unit-ml", label: "Mililiter", hint: "ml · volume", meta: { symbol: "ml" } },
    { value: "unit-l", label: "Liter", hint: "l · volume", meta: { symbol: "l" } },
    { value: "unit-pcs", label: "Pieces", hint: "pcs · jumlah", meta: { symbol: "pcs" } },
  ],
  "/categories": [
    { value: "cat-coffee", label: "Kopi", hint: "Kategori utama · 4 produk" },
    { value: "cat-coffee-milk", label: "Kopi Susu", hint: "Sub dari Kopi · 2 produk" },
    { value: "cat-tea", label: "Teh & Matcha", hint: "Kategori utama · 2 produk" },
    { value: "cat-food", label: "Makanan", hint: "Kategori utama · 3 produk" },
    { value: "cat-snack", label: "Snack", hint: "Sub dari Makanan · 1 produk" },
    { value: "cat-merch", label: "Merchandise", hint: "Kategori utama · 0 produk" },
  ],
  "/expense-categories": [
    { value: "expcat-operasional", label: "Operasional Harian", hint: "EXP-OPS · 12 transaksi" },
    { value: "expcat-listrik", label: "Listrik & Air", hint: "EXP-UTIL · 8 transaksi" },
    { value: "expcat-gaji", label: "Gaji & Bonus", hint: "EXP-HR · 6 transaksi" },
    { value: "expcat-marketing", label: "Marketing", hint: "EXP-MKT · 4 transaksi" },
    { value: "expcat-sewa", label: "Sewa Tempat", hint: "EXP-RENT · 2 transaksi" },
  ],
  "/products": [
    { value: "prod-americano", label: "Americano", hint: "P-001 · Kopi · Rp 18.000" },
    { value: "prod-latte", label: "Kopi Susu Gula Aren", hint: "P-002 · Kopi Susu · Rp 25.000" },
    { value: "prod-matcha", label: "Matcha Latte", hint: "P-003 · Teh & Matcha · Rp 27.000" },
    { value: "prod-croissant", label: "Butter Croissant", hint: "P-004 · Makanan · Rp 22.000" },
    { value: "prod-fries", label: "Truffle Fries", hint: "P-005 · Snack · Rp 24.000" },
    { value: "prod-tea", label: "Lemon Tea", hint: "P-006 · Teh & Matcha · Rp 16.000" },
  ],
  "/ingredients": [
    { value: "ing-beans", label: "Biji Kopi Arabika", hint: "I-001 · g · stok 4.230 g", meta: { baseUnitId: "unit-g", baseUnitSymbol: "g", averageUnitCost: 180 } },
    { value: "ing-milk", label: "Susu UHT Full Cream", hint: "I-002 · ml · stok 12.400 ml", meta: { baseUnitId: "unit-ml", baseUnitSymbol: "ml", averageUnitCost: 22 } },
    { value: "ing-matcha", label: "Bubuk Matcha Premium", hint: "I-003 · g · stok 780 g", meta: { baseUnitId: "unit-g", baseUnitSymbol: "g", averageUnitCost: 420 } },
    { value: "ing-sugar", label: "Gula Aren Cair", hint: "I-004 · ml · stok 3.100 ml", meta: { baseUnitId: "unit-ml", baseUnitSymbol: "ml", averageUnitCost: 35 } },
    { value: "ing-cup", label: "Cup 16 oz", hint: "I-005 · pcs · stok 540 pcs", meta: { baseUnitId: "unit-pcs", baseUnitSymbol: "pcs", averageUnitCost: 1200 } },
    { value: "ing-butter", label: "Butter Anchor", hint: "I-006 · g · stok 1.900 g", meta: { baseUnitId: "unit-g", baseUnitSymbol: "g", averageUnitCost: 160 } },
  ],
  "/locations": [
    { value: "loc-bar", label: "Bar Utama", hint: "LOC-01 · Senayan · aktif" },
    { value: "loc-gudang", label: "Gudang Belakang", hint: "LOC-02 · Senayan · aktif" },
    { value: "loc-display", label: "Display Pastry", hint: "LOC-03 · Senayan · aktif" },
    { value: "loc-bandung", label: "Gudang Bandung", hint: "LOC-04 · Bandung · aktif" },
  ],
  "/suppliers": [
    { value: "sup-kopi", label: "PT Kopi Nusantara", hint: "SUP-001 · Rina · 0812-1111-2001" },
    { value: "sup-dairy", label: "CV Susu Segar Jaya", hint: "SUP-002 · Andi · 0813-2222-3002" },
    { value: "sup-packaging", label: "PT Kemas Rapi", hint: "SUP-003 · Sinta · 0815-3333-4003" },
  ],
  "/purchase-orders": [
    { value: "po-001", label: "PO-2026-0001", hint: "PT Kopi Nusantara · Diterima" },
    { value: "po-002", label: "PO-2026-0002", hint: "CV Susu Segar Jaya · Diterima sebagian" },
    { value: "po-003", label: "PO-2026-0003", hint: "PT Kemas Rapi · Dipesan" },
    { value: "po-004", label: "PO-2026-0004", hint: "PT Kopi Nusantara · Draft" },
  ],
  "/purchase-order-lines": [
    { value: "pol-001-a", label: "Biji Kopi Arabika — 5.000 g", hint: "PO-2026-0001 · I-001 · Rp 180/g", meta: { ingredientId: "ing-beans", unitId: "unit-g", unitCost: 180, orderedQuantity: 5000 } },
    { value: "pol-001-b", label: "Susu UHT Full Cream — 12.000 ml", hint: "PO-2026-0001 · I-002 · Rp 22/ml", meta: { ingredientId: "ing-milk", unitId: "unit-ml", unitCost: 22, orderedQuantity: 12000 } },
    { value: "pol-002-a", label: "Susu UHT Full Cream — 20.000 ml", hint: "PO-2026-0002 · I-002 · Rp 22/ml", meta: { ingredientId: "ing-milk", unitId: "unit-ml", unitCost: 22, orderedQuantity: 20000 } },
    { value: "pol-003-a", label: "Cup 16 oz — 1.000 pcs", hint: "PO-2026-0003 · I-005 · Rp 1.200/pcs", meta: { ingredientId: "ing-cup", unitId: "unit-pcs", unitCost: 1200, orderedQuantity: 1000 } },
    { value: "pol-004-a", label: "Bubuk Matcha Premium — 1.000 g", hint: "PO-2026-0004 · I-003 · Rp 420/g", meta: { ingredientId: "ing-matcha", unitId: "unit-g", unitCost: 420, orderedQuantity: 1000 } },
  ],
  "/ingredient-lots": [
    { value: "lot-beans-0626", label: "LOT-BEAN-0626", hint: "Biji Kopi Arabika · exp 10 Jan 2027 · 5.000 g", meta: { ingredientId: "ing-beans", unitId: "unit-g" } },
    { value: "lot-milk-1226", label: "LOT-MILK-1226", hint: "Susu UHT · exp 28 Des 2026 · 12.000 ml", meta: { ingredientId: "ing-milk", unitId: "unit-ml" } },
    { value: "lot-matcha-1126", label: "LOT-MATCHA-1126", hint: "Matcha Premium · exp 20 Feb 2027 · 1.000 g", meta: { ingredientId: "ing-matcha", unitId: "unit-g" } },
    { value: "lot-cup-2026", label: "LOT-CUP-2026", hint: "Cup 16 oz · tanpa kedaluwarsa · 1.000 pcs", meta: { ingredientId: "ing-cup", unitId: "unit-pcs" } },
  ],
  "/traceability/batches": [
    { value: "batch-1201", label: "BATCH-2606-01", hint: "Kopi Susu Gula Aren · 120 cup · Dilepas" },
    { value: "batch-1202", label: "BATCH-2606-02", hint: "Matcha Latte · 80 cup · Dilepas" },
    { value: "batch-1203", label: "BATCH-2606-03", hint: "Americano · 150 cup · Dilepas" },
    { value: "batch-1204", label: "BATCH-2606-04", hint: "Butter Croissant · 60 pcs · Ditarik" },
  ],
};

/* ------------------------------------------------------------------ */
/* Profil tenant (tenants-me) — dipakai halaman profil usaha.          */
/* ------------------------------------------------------------------ */

export const tenantProfile: DummyRow = {
  id: "tenant-omzetly",
  name: "Omzetly Coffee",
  legal_name: "PT Omzetly Rasa Nusantara",
  business_type: "F&B",
  timezone: "Asia/Jakarta",
  currency: "IDR",
  status: "active",
  email: "hello@omzetly.id",
  phone: "021-5550-100",
  address: "Jl. Asia Afrika No. 8, Senayan, Jakarta Selatan 10270",
  tax_id: "01.234.567.8-901.000",
  joined_at: "2024-02-14",
  branches_count: 3,
  members_count: 5,
};

/* ------------------------------------------------------------------ */
/* Data tabel per modul.                                               */
/* ------------------------------------------------------------------ */

const seed: Record<string, DummyRow[]> = {
  "tenants-me": [tenantProfile],

  "tenants-members": [
    { id: "usr-ayu", display_name: "Ayu Lestari", email: "ayu@omzetly.id", role: "owner", status: "active", joined_at: "2024-02-14" },
    { id: "usr-bima", display_name: "Bima Pratama", email: "bima@omzetly.id", role: "manager", status: "active", joined_at: "2024-03-02" },
    { id: "usr-citra", display_name: "Citra Dewi", email: "citra@omzetly.id", role: "cashier", status: "active", joined_at: "2025-08-11" },
    { id: "usr-dewi", display_name: "Dewi Anggraini", email: "dewi@omzetly.id", role: "inventory_staff", status: "active", joined_at: "2025-11-24" },
    { id: "usr-fajar", display_name: "Fajar Nugroho", email: "fajar@omzetly.id", role: "viewer", status: "invited", joined_at: "2026-11-30" },
  ],

  memberships: [
    { id: "mem-001", display_name: "Ayu Lestari", email: "ayu@omzetly.id", user_id: "usr-ayu", role: "owner", status: "active", joined_at: "2024-02-14T08:00:00Z" },
    { id: "mem-002", display_name: "Bima Pratama", email: "bima@omzetly.id", user_id: "usr-bima", role: "manager", status: "active", joined_at: "2024-03-02T08:00:00Z" },
    { id: "mem-003", display_name: "Citra Dewi", email: "citra@omzetly.id", user_id: "usr-citra", role: "cashier", status: "active", joined_at: "2025-08-11T08:00:00Z" },
    { id: "mem-004", display_name: "Dewi Anggraini", email: "dewi@omzetly.id", user_id: "usr-dewi", role: "inventory_staff", status: "active", joined_at: "2025-11-24T08:00:00Z" },
    { id: "mem-005", display_name: "Fajar Nugroho", email: "fajar@omzetly.id", user_id: "usr-fajar", role: "viewer", status: "invited", joined_at: "2026-11-30T08:00:00Z" },
    { id: "mem-006", display_name: "Raka Mahendra", email: "raka@omzetly.id", user_id: "usr-raka", role: "cashier", status: "invited", joined_at: "2026-12-02T08:00:00Z" },
  ],

  branches: [
    { id: "br-senayan", name: "Omzetly Coffee Senayan", code: "BR-001", address: "Jl. Asia Afrika No. 8, Jakarta Selatan", phone: "021-5550-101", timezone: "Asia/Jakarta", is_active: true },
    { id: "br-bandung", name: "Omzetly Coffee Bandung", code: "BR-002", address: "Jl. Braga No. 21, Bandung", phone: "022-4200-202", timezone: "Asia/Jakarta", is_active: true },
    { id: "br-surabaya", name: "Omzetly Coffee Surabaya", code: "BR-003", address: "Jl. Darmo No. 55, Surabaya", phone: "031-5600-303", timezone: "Asia/Jakarta", is_active: false },
  ],

  units: [
    { id: "unit-g", name: "Gram", symbol: "g", dimension: "mass", is_base: true },
    { id: "unit-kg", name: "Kilogram", symbol: "kg", dimension: "mass", is_base: false },
    { id: "unit-ml", name: "Mililiter", symbol: "ml", dimension: "volume", is_base: true },
    { id: "unit-l", name: "Liter", symbol: "l", dimension: "volume", is_base: false },
    { id: "unit-pcs", name: "Pieces", symbol: "pcs", dimension: "count", is_base: true },
  ],

  "unit-conversions": [
    { id: "uc-001", from_unit_id: "unit-kg", to_unit_id: "unit-g", factor: 1000 },
    { id: "uc-002", from_unit_id: "unit-l", to_unit_id: "unit-ml", factor: 1000 },
    { id: "uc-003", from_unit_id: "unit-g", to_unit_id: "unit-mg", factor: 1000 },
  ],

  categories: [
    { id: "cat-coffee", name: "Kopi", parent_id: null },
    { id: "cat-coffee-milk", name: "Kopi Susu", parent_id: "cat-coffee" },
    { id: "cat-tea", name: "Teh & Matcha", parent_id: null },
    { id: "cat-food", name: "Makanan", parent_id: null },
    { id: "cat-snack", name: "Snack", parent_id: "cat-food" },
    { id: "cat-merch", name: "Merchandise", parent_id: null },
  ],

  products: [
    { id: "prod-americano", sku: "P-001", name: "Americano", category_id: "cat-coffee", cost_price: 6500, sale_price: 18000, ingredients_summary: "Espresso · Air", is_active: true, track_inventory: true },
    { id: "prod-latte", sku: "P-002", name: "Kopi Susu Gula Aren", category_id: "cat-coffee-milk", cost_price: 9200, sale_price: 25000, ingredients_summary: "Espresso · Susu · Gula aren", is_active: true, track_inventory: true },
    { id: "prod-matcha", sku: "P-003", name: "Matcha Latte", category_id: "cat-tea", cost_price: 10500, sale_price: 27000, ingredients_summary: "Matcha · Susu", is_active: true, track_inventory: true },
    { id: "prod-croissant", sku: "P-004", name: "Butter Croissant", category_id: "cat-food", cost_price: 12000, sale_price: 22000, ingredients_summary: "Butter · Tepung", is_active: true, track_inventory: true },
    { id: "prod-fries", sku: "P-005", name: "Truffle Fries", category_id: "cat-snack", cost_price: 11000, sale_price: 24000, ingredients_summary: "Kentang · Truffle oil", is_active: true, track_inventory: false },
    { id: "prod-tea", sku: "P-006", name: "Lemon Tea", category_id: "cat-tea", cost_price: 4200, sale_price: 16000, ingredients_summary: "Teh · Lemon", is_active: false, track_inventory: false },
  ],

  ingredients: [
    { id: "ing-beans", name: "Biji Kopi Arabika", sku: "I-001", base_unit_id: "unit-g", reorder_point: 2000, target_stock: 8000, average_unit_cost: 180, shelf_life_days: 90 },
    { id: "ing-milk", name: "Susu UHT Full Cream", sku: "I-002", base_unit_id: "unit-ml", reorder_point: 6000, target_stock: 20000, average_unit_cost: 22, shelf_life_days: 30 },
    { id: "ing-matcha", name: "Bubuk Matcha Premium", sku: "I-003", base_unit_id: "unit-g", reorder_point: 500, target_stock: 2000, average_unit_cost: 420, shelf_life_days: 120 },
    { id: "ing-sugar", name: "Gula Aren Cair", sku: "I-004", base_unit_id: "unit-ml", reorder_point: 1500, target_stock: 5000, average_unit_cost: 35, shelf_life_days: 45 },
    { id: "ing-cup", name: "Cup 16 oz", sku: "I-005", base_unit_id: "unit-pcs", reorder_point: 300, target_stock: 1500, average_unit_cost: 1200, shelf_life_days: 0 },
    { id: "ing-butter", name: "Butter Anchor", sku: "I-006", base_unit_id: "unit-g", reorder_point: 800, target_stock: 3000, average_unit_cost: 160, shelf_life_days: 60 },
  ],

  recipes: [
    { id: "rec-001", product_id: "prod-americano", ingredient_id: "ing-beans", quantity: 18, expected_yield: 1, valid_from: "2026-01-01" },
    { id: "rec-002", product_id: "prod-latte", ingredient_id: "ing-beans", quantity: 18, expected_yield: 1, valid_from: "2026-01-01" },
    { id: "rec-003", product_id: "prod-latte", ingredient_id: "ing-milk", quantity: 180, expected_yield: 1, valid_from: "2026-01-01" },
    { id: "rec-004", product_id: "prod-latte", ingredient_id: "ing-sugar", quantity: 25, expected_yield: 1, valid_from: "2026-01-01" },
    { id: "rec-005", product_id: "prod-matcha", ingredient_id: "ing-matcha", quantity: 6, expected_yield: 1, valid_from: "2026-02-01" },
    { id: "rec-006", product_id: "prod-matcha", ingredient_id: "ing-milk", quantity: 200, expected_yield: 1, valid_from: "2026-02-01" },
  ],

  locations: [
    { id: "loc-bar", branch_id: "br-senayan", name: "Bar Utama", is_active: true },
    { id: "loc-gudang", branch_id: "br-senayan", name: "Gudang Belakang", is_active: true },
    { id: "loc-display", branch_id: "br-senayan", name: "Display Pastry", is_active: true },
    { id: "loc-bandung", branch_id: "br-bandung", name: "Gudang Bandung", is_active: true },
  ],

  suppliers: [
    { id: "sup-kopi", name: "PT Kopi Nusantara", contact_name: "Rina Kusuma", phone: "0812-1111-2001", email: "rina@kopinusantara.co.id", address: "Jl. Puncak No. 12, Bandung", notes: "Pengiriman setiap Selasa & Kamis.", is_active: true },
    { id: "sup-dairy", name: "CV Susu Segar Jaya", contact_name: "Andi Wijaya", phone: "0813-2222-3002", email: "andi@sususegar.id", address: "Jl. Raya Bogor KM 18, Jakarta", notes: "Minimal order 20 liter.", is_active: true },
    { id: "sup-packaging", name: "PT Kemas Rapi", contact_name: "Sinta Maharani", phone: "0815-3333-4003", email: "sales@kemasrapi.id", address: "Kawasan Industri Pulogadung, Jakarta", notes: null, is_active: true },
  ],

  "expense-categories": [
    { id: "expcat-operasional", name: "Operasional Harian" },
    { id: "expcat-listrik", name: "Listrik & Air" },
    { id: "expcat-gaji", name: "Gaji & Bonus" },
    { id: "expcat-marketing", name: "Marketing" },
    { id: "expcat-sewa", name: "Sewa Tempat" },
  ],

  expenses: [
    { id: "exp-001", expense_number: "EXP-2026-0118", description: "Tagihan listrik & air November", branch_id: "br-senayan", category_id: "expcat-listrik", amount: 1850000, spent_at: "2026-12-02T09:00:00Z", payment_method: "bank_transfer", status: "posted", vendor_name: "PLN & PAM", notes: "Pembayaran otomatis." },
    { id: "exp-002", expense_number: "EXP-2026-0119", description: "Gaji barista Desember", branch_id: "br-senayan", category_id: "expcat-gaji", amount: 12400000, spent_at: "2026-12-01T08:30:00Z", payment_method: "bank_transfer", status: "posted", vendor_name: "Payroll internal", notes: null },
    { id: "exp-003", expense_number: "EXP-2026-0120", description: "Iklan Instagram & TikTok", branch_id: "br-senayan", category_id: "expcat-marketing", amount: 2400000, spent_at: "2026-12-03T15:00:00Z", payment_method: "e_wallet", status: "posted", vendor_name: "Meta Ads", notes: "Kampanye menu baru." },
    { id: "exp-004", expense_number: "EXP-2026-0121", description: "Sewa tempat Desember", branch_id: "br-bandung", category_id: "expcat-sewa", amount: 7500000, spent_at: "2026-12-01T10:00:00Z", payment_method: "bank_transfer", status: "posted", vendor_name: "Gedung Braga", notes: null },
    { id: "exp-005", expense_number: "EXP-2026-0122", description: "Pembelian cleaning kit", branch_id: "br-senayan", category_id: "expcat-operasional", amount: 385000, spent_at: "2026-12-04T11:15:00Z", payment_method: "cash", status: "draft", vendor_name: "Toko Bangunan Sejahtera", notes: "Menunggu struk." },
    { id: "exp-006", expense_number: "EXP-2026-0123", description: "Servis mesin espresso", branch_id: "br-senayan", category_id: "expcat-operasional", amount: 950000, spent_at: "2026-12-05T13:00:00Z", payment_method: "card", status: "posted", vendor_name: "La Marzocco Service", notes: null },
  ],

  "purchase-orders": [
    {
      id: "po-001", order_number: "PO-2026-0001", status: "received", ordered_at: "2026-11-24T09:00:00Z", expected_at: "2026-11-27T09:00:00Z",
      branch_id: "br-senayan", supplier_id: "sup-kopi", notes: "Kirim ke gudang belakang.",
      lines: [
        { purchase_order_line_id: "pol-001-a", ingredient_id: "ing-beans", ordered_quantity: 5000, unit_id: "unit-g", unit_cost: 180 },
        { purchase_order_line_id: "pol-001-b", ingredient_id: "ing-milk", ordered_quantity: 12000, unit_id: "unit-ml", unit_cost: 22 },
      ],
    },
    {
      id: "po-002", order_number: "PO-2026-0002", status: "partially_received", ordered_at: "2026-11-29T10:00:00Z", expected_at: "2026-12-03T10:00:00Z",
      branch_id: "br-senayan", supplier_id: "sup-dairy", notes: "Susu datang bertahap.",
      lines: [{ purchase_order_line_id: "pol-002-a", ingredient_id: "ing-milk", ordered_quantity: 20000, unit_id: "unit-ml", unit_cost: 22 }],
    },
    {
      id: "po-003", order_number: "PO-2026-0003", status: "ordered", ordered_at: "2026-12-02T14:00:00Z", expected_at: "2026-12-08T09:00:00Z",
      branch_id: "br-senayan", supplier_id: "sup-packaging", notes: "Cup dan lid.",
      lines: [{ purchase_order_line_id: "pol-003-a", ingredient_id: "ing-cup", ordered_quantity: 1000, unit_id: "unit-pcs", unit_cost: 1200 }],
    },
    {
      id: "po-004", order_number: "PO-2026-0004", status: "draft", ordered_at: "2026-12-06T11:00:00Z", expected_at: "2026-12-12T09:00:00Z",
      branch_id: "br-bandung", supplier_id: "sup-kopi", notes: "Menunggu approval owner.",
      lines: [{ purchase_order_line_id: "pol-004-a", ingredient_id: "ing-matcha", ordered_quantity: 1000, unit_id: "unit-g", unit_cost: 420 }],
    },
  ],

  "goods-receipts": [
    {
      id: "gr-001", receipt_number: "GR-2026-0041", received_at: "2026-11-27T10:30:00Z", status: "posted",
      location_id: "loc-gudang", purchase_order_id: "po-001", branch_id: "br-senayan", notes: "Semua item sesuai PO.",
      lines: [
        { purchase_order_line_id: "pol-001-a", ingredient_id: "ing-beans", ingredient_lot_id: "lot-beans-0626", received_quantity: 5000, unit_id: "unit-g", unit_cost: 180 },
        { purchase_order_line_id: "pol-001-b", ingredient_id: "ing-milk", ingredient_lot_id: "lot-milk-1226", received_quantity: 12000, unit_id: "unit-ml", unit_cost: 22 },
      ],
    },
    {
      id: "gr-002", receipt_number: "GR-2026-0042", received_at: "2026-12-03T09:20:00Z", status: "partially_received",
      location_id: "loc-gudang", purchase_order_id: "po-002", branch_id: "br-senayan", notes: "Baru 12.000 ml dari 20.000 ml.",
      lines: [{ purchase_order_line_id: "pol-002-a", ingredient_id: "ing-milk", ingredient_lot_id: "lot-milk-1226", received_quantity: 12000, unit_id: "unit-ml", unit_cost: 22 }],
    },
    {
      id: "gr-003", receipt_number: "GR-2026-0043", received_at: "2026-12-06T16:00:00Z", status: "draft",
      location_id: "loc-bandung", purchase_order_id: "po-004", branch_id: "br-bandung", notes: "Draft penerimaan matcha.",
      lines: [{ purchase_order_line_id: "pol-004-a", ingredient_id: "ing-matcha", ingredient_lot_id: "lot-matcha-1126", received_quantity: 1000, unit_id: "unit-g", unit_cost: 420 }],
    },
  ],

  sales: [
    {
      id: "sale-001", receipt_number: "INV-2026-1201", items_summary: "2× Kopi Susu Gula Aren, 1× Croissant", status: "completed",
      payment_methods: "QRIS", sold_at: "2026-12-06T08:15:00Z", total_amount: 72000, branch_id: "br-senayan", channel: "in_store", discount_amount: 0, tax_amount: 0,
      notes: null,
      lines: [
        { product_id: "prod-latte", quantity: 2, unit_price: 25000, location_id: "loc-bar", discount_amount: 0, tax_amount: 0, cost_amount: 18400, calculation_method: "sold" },
        { product_id: "prod-croissant", quantity: 1, unit_price: 22000, location_id: "loc-display", discount_amount: 0, tax_amount: 0, cost_amount: 12000, calculation_method: "sold" },
      ],
      payments: [{ method: "e_wallet", amount: 72000, status: "settled", reference: "QRIS-9F2A1", paid_at: "2026-12-06T08:15:10Z" }],
    },
    {
      id: "sale-002", receipt_number: "INV-2026-1202", items_summary: "1× Matcha Latte, 1× Lemon Tea", status: "completed",
      payment_methods: "Tunai", sold_at: "2026-12-06T10:42:00Z", total_amount: 43000, branch_id: "br-senayan", channel: "in_store", discount_amount: 0, tax_amount: 0,
      notes: null,
      lines: [
        { product_id: "prod-matcha", quantity: 1, unit_price: 27000, location_id: "loc-bar", discount_amount: 0, tax_amount: 0, cost_amount: 10500, calculation_method: "sold" },
        { product_id: "prod-tea", quantity: 1, unit_price: 16000, location_id: "loc-bar", discount_amount: 0, tax_amount: 0, cost_amount: 4200, calculation_method: "sold" },
      ],
      payments: [{ method: "cash", amount: 43000, status: "settled", reference: null, paid_at: "2026-12-06T10:42:30Z" }],
    },
    {
      id: "sale-003", receipt_number: "INV-2026-1203", items_summary: "3× Americano", status: "refunded",
      payment_methods: "Kartu", sold_at: "2026-12-05T14:20:00Z", total_amount: 54000, branch_id: "br-bandung", channel: "online", discount_amount: 0, tax_amount: 0,
      notes: "Refund karena pesanan ganda.",
      lines: [{ product_id: "prod-americano", quantity: 3, unit_price: 18000, location_id: "loc-bandung", discount_amount: 0, tax_amount: 0, cost_amount: 19500, calculation_method: "sold" }],
      payments: [{ method: "card", amount: 54000, status: "refunded", reference: "CARD-7711", paid_at: "2026-12-05T14:20:30Z" }],
    },
    {
      id: "sale-004", receipt_number: "INV-2026-1204", items_summary: "1× Truffle Fries, 1× Kopi Susu", status: "voided",
      payment_methods: "QRIS", sold_at: "2026-12-04T19:05:00Z", total_amount: 49000, branch_id: "br-senayan", channel: "in_store", discount_amount: 0, tax_amount: 0,
      notes: "Dibatalkan oleh kasir.",
      lines: [
        { product_id: "prod-fries", quantity: 1, unit_price: 24000, location_id: "loc-bar", discount_amount: 0, tax_amount: 0, cost_amount: 11000, calculation_method: "sold" },
        { product_id: "prod-latte", quantity: 1, unit_price: 25000, location_id: "loc-bar", discount_amount: 0, tax_amount: 0, cost_amount: 9200, calculation_method: "sold" },
      ],
      payments: [{ method: "e_wallet", amount: 49000, status: "failed", reference: "QRIS-1A2B3", paid_at: "2026-12-04T19:05:30Z" }],
    },
    {
      id: "sale-005", receipt_number: "INV-2026-1205", items_summary: "4× Kopi Susu Gula Aren", status: "completed",
      payment_methods: "QRIS", sold_at: "2026-12-03T09:30:00Z", total_amount: 100000, branch_id: "br-senayan", channel: "in_store", discount_amount: 0, tax_amount: 0,
      notes: "Pesanan kantor.",
      lines: [{ product_id: "prod-latte", quantity: 4, unit_price: 25000, location_id: "loc-bar", discount_amount: 0, tax_amount: 0, cost_amount: 36800, calculation_method: "sold" }],
      payments: [{ method: "e_wallet", amount: 100000, status: "settled", reference: "QRIS-8C7D6", paid_at: "2026-12-03T09:30:20Z" }],
    },
  ],

  "waste-events": [
    {
      id: "waste-001", event_number: "WST-2026-0031", reason: "expired", occurred_at: "2026-12-05T18:00:00Z", status: "posted",
      branch_id: "br-senayan", location_id: "loc-gudang", notes: "Susu melewati masa simpan.", estimated_waste_loss: 26400,
      lines: [{ ingredient_id: "ing-milk", quantity: 1200, unit_id: "unit-ml", estimated_unit_cost: 22 }],
    },
    {
      id: "waste-002", event_number: "WST-2026-0032", reason: "spoilage", occurred_at: "2026-12-04T20:30:00Z", status: "posted",
      branch_id: "br-senayan", location_id: "loc-display", notes: "Croissant tidak terjual.", estimated_waste_loss: 36000,
      lines: [{ ingredient_id: "ing-butter", quantity: 225, unit_id: "unit-g", estimated_unit_cost: 160 }],
    },
    {
      id: "waste-003", event_number: "WST-2026-0033", reason: "quality_issue", occurred_at: "2026-12-03T11:00:00Z", status: "draft",
      branch_id: "br-bandung", location_id: "loc-bandung", notes: "Matcha menggumpal.", estimated_waste_loss: 12600,
      lines: [{ ingredient_id: "ing-matcha", quantity: 30, unit_id: "unit-g", estimated_unit_cost: 420 }],
    },
    {
      id: "waste-004", event_number: "WST-2026-0034", reason: "overproduction", occurred_at: "2026-12-02T21:00:00Z", status: "posted",
      branch_id: "br-senayan", location_id: "loc-bar", notes: "Kopi diseduh berlebih.", estimated_waste_loss: 5400,
      lines: [{ ingredient_id: "ing-beans", quantity: 30, unit_id: "unit-g", estimated_unit_cost: 180 }],
    },
  ],

  "inventory-movements": [
    { id: "mv-001", occurred_at: "2026-11-27T10:30:00Z", movement_type: "purchase_receipt", quantity_delta: 5000, ingredient_id: "ing-beans", location_id: "loc-gudang", reference: "GR-2026-0041", notes: "Penerimaan PO-2026-0001" },
    { id: "mv-002", occurred_at: "2026-12-03T09:20:00Z", movement_type: "purchase_receipt", quantity_delta: 12000, ingredient_id: "ing-milk", location_id: "loc-gudang", reference: "GR-2026-0042", notes: "Penerimaan PO-2026-0002" },
    { id: "mv-003", occurred_at: "2026-12-05T18:00:00Z", movement_type: "waste", quantity_delta: -1200, ingredient_id: "ing-milk", location_id: "loc-gudang", reference: "WST-2026-0031", notes: "Susu kedaluwarsa" },
    { id: "mv-004", occurred_at: "2026-12-06T08:15:00Z", movement_type: "sale_consumption", quantity_delta: -54, ingredient_id: "ing-beans", location_id: "loc-bar", reference: "INV-2026-1201", notes: "Pemakaian penjualan" },
    { id: "mv-005", occurred_at: "2026-12-06T09:00:00Z", movement_type: "adjustment_out", quantity_delta: -300, ingredient_id: "ing-sugar", location_id: "loc-bar", reference: "ADJ-2026-0007", notes: "Koreksi stock opname" },
    { id: "mv-006", occurred_at: "2026-12-06T09:00:00Z", movement_type: "adjustment_in", quantity_delta: 500, ingredient_id: "ing-cup", location_id: "loc-gudang", reference: "ADJ-2026-0008", notes: "Penyesuaian cup" },
  ],

  "inventory-balances": [
    { id: "bal-001", ingredient_id: "ing-beans", quantity_on_hand: 4230, location_id: "loc-gudang", updated_at: "2026-12-06T09:00:00Z" },
    { id: "bal-002", ingredient_id: "ing-milk", quantity_on_hand: 12400, location_id: "loc-gudang", updated_at: "2026-12-06T09:00:00Z" },
    { id: "bal-003", ingredient_id: "ing-matcha", quantity_on_hand: 780, location_id: "loc-gudang", updated_at: "2026-12-06T09:00:00Z" },
    { id: "bal-004", ingredient_id: "ing-sugar", quantity_on_hand: 3100, location_id: "loc-bar", updated_at: "2026-12-06T09:00:00Z" },
    { id: "bal-005", ingredient_id: "ing-cup", quantity_on_hand: 540, location_id: "loc-gudang", updated_at: "2026-12-06T09:00:00Z" },
    { id: "bal-006", ingredient_id: "ing-butter", quantity_on_hand: 1900, location_id: "loc-gudang", updated_at: "2026-12-06T09:00:00Z" },
  ],

  "reports-daily": [
    { id: "daily-1206", business_date: "2026-12-06", transaction_count: 48, net_sales: 3825000, estimated_waste_loss: 26400, gross_profit: 2050000 },
    { id: "daily-1205", business_date: "2026-12-05", transaction_count: 51, net_sales: 4210000, estimated_waste_loss: 62400, gross_profit: 2280000 },
    { id: "daily-1204", business_date: "2026-12-04", transaction_count: 39, net_sales: 2980000, estimated_waste_loss: 18000, gross_profit: 1560000 },
    { id: "daily-1203", business_date: "2026-12-03", transaction_count: 57, net_sales: 4650000, estimated_waste_loss: 32000, gross_profit: 2510000 },
    { id: "daily-1202", business_date: "2026-12-02", transaction_count: 44, net_sales: 3560000, estimated_waste_loss: 28500, gross_profit: 1910000 },
    { id: "daily-1201", business_date: "2026-12-01", transaction_count: 35, net_sales: 2740000, estimated_waste_loss: 15200, gross_profit: 1440000 },
  ],

  "reports-product-margin": [
    { id: "margin-001", product_name_snapshot: "Kopi Susu Gula Aren", net_sales: 12400000, cost_of_goods_sold: 4560000, gross_profit: 7840000, margin_percent: 63.2 },
    { id: "margin-002", product_name_snapshot: "Matcha Latte", net_sales: 8640000, cost_of_goods_sold: 3360000, gross_profit: 5280000, margin_percent: 61.1 },
    { id: "margin-003", product_name_snapshot: "Americano", net_sales: 6480000, cost_of_goods_sold: 2340000, gross_profit: 4140000, margin_percent: 63.9 },
    { id: "margin-004", product_name_snapshot: "Butter Croissant", net_sales: 3520000, cost_of_goods_sold: 1920000, gross_profit: 1600000, margin_percent: 45.5 },
    { id: "margin-005", product_name_snapshot: "Truffle Fries", net_sales: 2880000, cost_of_goods_sold: 1320000, gross_profit: 1560000, margin_percent: 54.2 },
  ],

  "reports-top-products": [
    { id: "top-001", product_name_snapshot: "Kopi Susu Gula Aren", units_sold: 496, net_sales: 12400000, gross_profit: 7840000 },
    { id: "top-002", product_name_snapshot: "Matcha Latte", units_sold: 320, net_sales: 8640000, gross_profit: 5280000 },
    { id: "top-003", product_name_snapshot: "Americano", units_sold: 360, net_sales: 6480000, gross_profit: 4140000 },
    { id: "top-004", product_name_snapshot: "Butter Croissant", units_sold: 160, net_sales: 3520000, gross_profit: 1600000 },
    { id: "top-005", product_name_snapshot: "Truffle Fries", units_sold: 120, net_sales: 2880000, gross_profit: 1560000 },
  ],

  "reports-inventory-valuation": [
    { id: "val-001", ingredient_name: "Biji Kopi Arabika", quantity_on_hand: 4230, average_unit_cost: 180, estimated_value: 761400, base_unit: "g" },
    { id: "val-002", ingredient_name: "Susu UHT Full Cream", quantity_on_hand: 12400, average_unit_cost: 22, estimated_value: 272800, base_unit: "ml" },
    { id: "val-003", ingredient_name: "Bubuk Matcha Premium", quantity_on_hand: 780, average_unit_cost: 420, estimated_value: 327600, base_unit: "g" },
    { id: "val-004", ingredient_name: "Gula Aren Cair", quantity_on_hand: 3100, average_unit_cost: 35, estimated_value: 108500, base_unit: "ml" },
    { id: "val-005", ingredient_name: "Cup 16 oz", quantity_on_hand: 540, average_unit_cost: 1200, estimated_value: 648000, base_unit: "pcs" },
    { id: "val-006", ingredient_name: "Butter Anchor", quantity_on_hand: 1900, average_unit_cost: 160, estimated_value: 304000, base_unit: "g" },
  ],

  "reports-low-stock": [
    { id: "low-001", name: "Bubuk Matcha Premium", quantity_on_hand: 780, reorder_point: 500, target_stock: 2000, base_unit: "g", status: "warning" },
    { id: "low-002", name: "Cup 16 oz", quantity_on_hand: 540, reorder_point: 300, target_stock: 1500, base_unit: "pcs", status: "warning" },
    { id: "low-003", name: "Butter Anchor", quantity_on_hand: 1900, reorder_point: 800, target_stock: 3000, base_unit: "g", status: "warning" },
    { id: "low-004", name: "Gula Aren Cair", quantity_on_hand: 3100, reorder_point: 1500, target_stock: 5000, base_unit: "ml", status: "warning" },
    { id: "low-005", name: "Susu UHT Full Cream", quantity_on_hand: 12400, reorder_point: 6000, target_stock: 20000, base_unit: "ml", status: "warning" },
  ],

  "forecasts-runs": [
    { id: "fc-001", generated_at: "2026-12-06T02:00:00Z", status: "completed", method: "moving_average", model_name: "Moving Average 14d", branch_id: "br-senayan", horizon_days: 14, items_count: 6 },
    { id: "fc-002", generated_at: "2026-12-05T02:00:00Z", status: "completed", method: "weighted_average", model_name: "Weighted Average 30d", branch_id: "br-senayan", horizon_days: 14, items_count: 6 },
    { id: "fc-003", generated_at: "2026-12-04T02:00:00Z", status: "failed", method: "moving_average", model_name: "Moving Average 14d", branch_id: "br-bandung", horizon_days: 7, items_count: 0 },
    { id: "fc-004", generated_at: "2026-12-03T02:00:00Z", status: "completed", method: "moving_average", model_name: "Moving Average 14d", branch_id: "br-senayan", horizon_days: 14, items_count: 6 },
  ],

  recommendations: [
    { id: "reco-001", recommendation_type: "restock", status: "new", confidence: 0.92, priority: "high", ingredient_id: "ing-beans", branch_id: "br-senayan", suggested_quantity: 4000, explanation: "Pemakaian biji kopi naik 18% dalam 7 hari terakhir. Stok diproyeksikan habis dalam 3 hari.", feedback: null, created_at: "2026-12-06T02:00:00Z" },
    { id: "reco-002", recommendation_type: "restock", status: "accepted", confidence: 0.88, priority: "high", ingredient_id: "ing-milk", branch_id: "br-senayan", suggested_quantity: 15000, explanation: "Susu UHT tersisa 12.400 ml, di bawah target 20.000 ml dengan lead time pemasok 2 hari.", feedback: "Sudah dibuatkan PO-2026-0005.", created_at: "2026-12-06T02:00:00Z" },
    { id: "reco-003", recommendation_type: "reduce_waste", status: "new", confidence: 0.74, priority: "medium", ingredient_id: "ing-butter", branch_id: "br-senayan", suggested_quantity: 0, explanation: "Limbah butter meningkat 22% pada akhir pekan. Pertimbangkan produksi croissant bertahap.", feedback: null, created_at: "2026-12-05T02:00:00Z" },
    { id: "reco-004", recommendation_type: "price_adjustment", status: "dismissed", confidence: 0.61, priority: "low", ingredient_id: null, branch_id: "br-bandung", suggested_quantity: 0, explanation: "Margin Matcha Latte turun ke 61%. Evaluasi harga jual atau ukuran porsi.", feedback: "Harga masih kompetitif, pantau 2 minggu lagi.", created_at: "2026-12-04T02:00:00Z" },
    { id: "reco-005", recommendation_type: "menu_engineering", status: "completed", confidence: 0.83, priority: "medium", ingredient_id: null, branch_id: "br-senayan", suggested_quantity: 0, explanation: "Lemon Tea memiliki penjualan rendah dan biaya bahan relatif tinggi. Pertimbangkan promosi bundling.", feedback: "Promo bundling dijalankan 1–7 Desember.", created_at: "2026-12-01T02:00:00Z" },
    { id: "reco-006", recommendation_type: "promotion", status: "expired", confidence: 0.55, priority: "low", ingredient_id: "ing-matcha", branch_id: "br-bandung", suggested_quantity: 0, explanation: "Stok matcha mendekati tanggal kedaluwarsa. Buat promo minuman matcha selama 3 hari.", feedback: null, created_at: "2026-11-28T02:00:00Z" },
    { id: "reco-007", recommendation_type: "restock", status: "new", confidence: 0.79, priority: "medium", ingredient_id: "ing-cup", branch_id: "br-senayan", suggested_quantity: 800, explanation: "Cup 16 oz tersisa 540 pcs. Dengan rata-rata pemakaian 180 pcs/hari, stok cukup untuk 3 hari.", feedback: null, created_at: "2026-12-06T02:00:00Z" },
  ],

  "traceability-certifications": [
    { id: "cert-001", supplier_id: "sup-kopi", certification_name: "HACCP", certificate_number: "HACCP-2026-118", issuer: "Sucofindo", issued_at: "2026-01-15", expires_at: "2027-01-14", verification_status: "verified", verification_notes: "Dokumen lengkap.", document_uri: "https://dummy.local/cert/haccp-118.pdf" },
    { id: "cert-002", supplier_id: "sup-dairy", certification_name: "Halal MUI", certificate_number: "HALAL-2025-8821", issuer: "BPJPH", issued_at: "2025-06-01", expires_at: "2027-05-31", verification_status: "verified", verification_notes: null, document_uri: "https://dummy.local/cert/halal-8821.pdf" },
    { id: "cert-003", supplier_id: "sup-packaging", certification_name: "Food Grade", certificate_number: "FG-2026-045", issuer: "SGS Indonesia", issued_at: "2026-03-10", expires_at: "2026-12-31", verification_status: "unverified", verification_notes: "Menunggu upload dokumen asli.", document_uri: null },
    { id: "cert-004", supplier_id: "sup-kopi", certification_name: "Organic", certificate_number: "ORG-2024-771", issuer: "Control Union", issued_at: "2024-09-01", expires_at: "2026-08-31", verification_status: "rejected", verification_notes: "Sertifikat sudah kedaluwarsa.", document_uri: "https://dummy.local/cert/org-771.pdf" },
  ],

  "traceability-batches": [
    { id: "batch-1201", batch_code: "BATCH-2606-01", product_id: "prod-latte", produced_at: "2026-12-06T07:00:00Z", expires_at: "2026-12-08", quantity: 120, status: "released", branch_id: "br-senayan" },
    { id: "batch-1202", batch_code: "BATCH-2606-02", product_id: "prod-matcha", produced_at: "2026-12-06T07:30:00Z", expires_at: "2026-12-08", quantity: 80, status: "released", branch_id: "br-senayan" },
    { id: "batch-1203", batch_code: "BATCH-2606-03", product_id: "prod-americano", produced_at: "2026-12-05T07:00:00Z", expires_at: "2026-12-07", quantity: 150, status: "released", branch_id: "br-senayan" },
    { id: "batch-1204", batch_code: "BATCH-2606-04", product_id: "prod-croissant", produced_at: "2026-12-04T06:00:00Z", expires_at: "2026-12-06", quantity: 60, status: "recalled", branch_id: "br-senayan" },
    { id: "batch-1205", batch_code: "BATCH-2606-05", product_id: "prod-latte", produced_at: "2026-12-03T07:00:00Z", expires_at: "2026-12-05", quantity: 100, status: "expired", branch_id: "br-bandung" },
  ],

  "traceability-batch-ingredients": [
    { id: "bi-001", batch_id: "batch-1201", ingredient_id: "ing-beans", ingredient_lot_id: "lot-beans-0626", quantity_used: 2160 },
    { id: "bi-002", batch_id: "batch-1201", ingredient_id: "ing-milk", ingredient_lot_id: "lot-milk-1226", quantity_used: 21600 },
    { id: "bi-003", batch_id: "batch-1201", ingredient_id: "ing-sugar", ingredient_lot_id: "lot-sugar-1126", quantity_used: 3000 },
    { id: "bi-004", batch_id: "batch-1202", ingredient_id: "ing-matcha", ingredient_lot_id: "lot-matcha-1126", quantity_used: 480 },
    { id: "bi-005", batch_id: "batch-1202", ingredient_id: "ing-milk", ingredient_lot_id: "lot-milk-1226", quantity_used: 16000 },
    { id: "bi-006", batch_id: "batch-1203", ingredient_id: "ing-beans", ingredient_lot_id: "lot-beans-0626", quantity_used: 2700 },
  ],

  "traceability-qr-tokens": [
    { id: "qr-001", batch_id: "batch-1201", token: "QR-BATCH-1201-A", is_active: true, created_at: "2026-12-06T07:05:00Z", scans_count: 34 },
    { id: "qr-002", batch_id: "batch-1202", token: "QR-BATCH-1202-A", is_active: true, created_at: "2026-12-06T07:35:00Z", scans_count: 18 },
    { id: "qr-003", batch_id: "batch-1203", token: "QR-BATCH-1203-A", is_active: false, created_at: "2026-12-05T07:05:00Z", scans_count: 51 },
    { id: "qr-004", batch_id: "batch-1204", token: "QR-BATCH-1204-A", is_active: false, created_at: "2026-12-04T06:05:00Z", scans_count: 12 },
  ],

  "audit-log": [
    { id: "log-001", occurred_at: "2026-12-06T09:12:00Z", action: "update", entity_table: "products", entity_id: "prod-latte", actor_email: "bima@omzetly.id", diff_summary: "sale_price: 24000 → 25000" },
    { id: "log-002", occurred_at: "2026-12-06T08:15:00Z", action: "create", entity_table: "sales", entity_id: "sale-001", actor_email: "citra@omzetly.id", diff_summary: "Transaksi INV-2026-1201 dibuat" },
    { id: "log-003", occurred_at: "2026-12-05T18:00:00Z", action: "create", entity_table: "waste_events", entity_id: "waste-001", actor_email: "dewi@omzetly.id", diff_summary: "Limbah susu 1.200 ml" },
    { id: "log-004", occurred_at: "2026-12-05T09:10:00Z", action: "adjust", entity_table: "inventory_balances", entity_id: "bal-004", actor_email: "dewi@omzetly.id", diff_summary: "Gula aren: 3.400 → 3.100 ml" },
    { id: "log-005", occurred_at: "2026-12-04T16:45:00Z", action: "update", entity_table: "memberships", entity_id: "mem-005", actor_email: "ayu@omzetly.id", diff_summary: "status: invited" },
    { id: "log-006", occurred_at: "2026-12-03T10:20:00Z", action: "delete", entity_table: "recipes", entity_id: "rec-099", actor_email: "bima@omzetly.id", diff_summary: "Resep lama dihapus" },
  ],

  "inventory-adjustments": [
    { id: "adj-001", branch_id: "br-senayan", location_id: "loc-gudang", ingredient_id: "ing-cup", movement_type: "adjustment_in", quantity: 500, unit_cost: 1200, occurred_at: "2026-12-06T09:00:00Z", source_type: "cycle_count", notes: "Penyesuaian cup hasil stock opname." },
    { id: "adj-002", branch_id: "br-senayan", location_id: "loc-bar", ingredient_id: "ing-sugar", movement_type: "adjustment_out", quantity: -300, unit_cost: 35, occurred_at: "2026-12-06T09:00:00Z", source_type: "cycle_count", notes: "Selisih hitung gula aren." },
    { id: "adj-003", branch_id: "br-senayan", location_id: "loc-gudang", ingredient_id: "ing-beans", movement_type: "adjustment_in", quantity: 250, unit_cost: 180, occurred_at: "2026-12-05T16:30:00Z", source_type: "stock_opname", notes: "Sisa biji kopi ditemukan di rak belakang." },
    { id: "adj-004", branch_id: "br-bandung", location_id: "loc-bandung", ingredient_id: "ing-matcha", movement_type: "adjustment_out", quantity: -120, unit_cost: 420, occurred_at: "2026-12-04T11:00:00Z", source_type: "quality_issue", notes: "Matcha menggumpal karena kelembapan." },
    { id: "adj-005", branch_id: "br-senayan", location_id: "loc-gudang", ingredient_id: "ing-milk", movement_type: "adjustment_out", quantity: -800, unit_cost: 22, occurred_at: "2026-12-03T18:00:00Z", source_type: "expired", notes: "Susu melewati tanggal kedaluwarsa." },
  ],
};

/* ------------------------------------------------------------------ */
/* Public helpers                                                      */
/* ------------------------------------------------------------------ */

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function getRows(key: string): DummyRow[] {
  return clone(seed[key] ?? []);
}

export function getTenantProfile(): DummyRow {
  return clone(tenantProfile);
}

export function getRelations(): Record<string, DummyOption[]> {
  return relationOptions;
}

export function createRecommendationDummy(sequence: number): DummyRow {
  const templates = [
    {
      recommendation_type: "restock",
      priority: "high",
      confidence: 0.9,
      ingredient_id: "ing-milk",
      suggested_quantity: 8000,
      explanation:
        "Proyeksi pemakaian 14 hari ke depan naik 12%. Stok susu saat ini berada di bawah titik order ulang.",
    },
    {
      recommendation_type: "reduce_waste",
      priority: "medium",
      confidence: 0.78,
      ingredient_id: "ing-butter",
      suggested_quantity: 0,
      explanation:
        "Produksi croissant melebihi permintaan pada hari Selasa–Kamis. Kurangi batch produksi 15%.",
    },
    {
      recommendation_type: "price_adjustment",
      priority: "low",
      confidence: 0.64,
      ingredient_id: null,
      suggested_quantity: 0,
      explanation:
        "Harga bahan naik 6% sementara harga jual tetap. Evaluasi ulang struktur harga menu.",
    },
  ];
  const template = templates[sequence % templates.length];
  return {
    id: `reco-dummy-${sequence}`,
    status: "new",
    branch_id: "br-senayan",
    feedback: null,
    created_at: "2026-12-07T02:00:00Z",
    ...template,
  };
}

/** Mock rows for modules that do not exist yet in the backend response. */
export const moduleSeeds = seed;

/** Convenience type re-export for consumers of the dummy layer. */
export type DummyResource = ResourceConfig;
export type DummyField = ResourceField;
export type DummyColumn = ResourceColumn;
