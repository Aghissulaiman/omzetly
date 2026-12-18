import type { ResourceColumn, ResourceConfig, ResourceField } from "./types";

/** ------------------------------------------------------------------
 *  KONFIGURASI FIELD MODUL
 *  File ini menambal metadata hasil generate (lib/modules/generated.ts)
 *  tanpa mengubah file generated. Aman dijalankan ulang kapan saja.
 *  ------------------------------------------------------------------ */

const ROLE_OPTIONS = [
  { value: "owner", label: "Pemilik" },
  { value: "admin", label: "Admin" },
  { value: "manager", label: "Manajer" },
  { value: "cashier", label: "Kasir" },
  { value: "inventory_staff", label: "Staf gudang" },
  { value: "viewer", label: "Pengamat" },
];

const MOVEMENT_OPTIONS = [
  { value: "adjustment_in", label: "Penyesuaian masuk" },
  { value: "adjustment_out", label: "Penyesuaian keluar" },
  { value: "opening", label: "Saldo awal" },
  { value: "return_in", label: "Retur masuk" },
  { value: "transfer_in", label: "Transfer masuk" },
  { value: "transfer_out", label: "Transfer keluar" },
];

const SOURCE_OPTIONS = [
  { value: "cycle_count", label: "Stock opname (cycle count)" },
  { value: "stock_opname", label: "Stock opname penuh" },
  { value: "expired", label: "Barang kedaluwarsa" },
  { value: "quality_issue", label: "Masalah kualitas" },
  { value: "other", label: "Lainnya" },
];

/* ------------------------------------------------------------------ */
/* Patch field per modul (shallow merge, itemFields di-merge by name). */
/* ------------------------------------------------------------------ */

const fieldPatches: Record<string, Record<string, Partial<ResourceField>>> = {
  memberships: {
    userId: {
      label: "Anggota tim",
      relationPath: "/tenant-users",
      section: "Anggota & akses",
      help: "Pilih anggota yang sudah terdaftar. Picker menampilkan nama, email, dan peran.",
    },
    role: {
      label: "Peran",
      type: "select",
      options: ROLE_OPTIONS,
      section: "Anggota & akses",
      help: "Peran menentukan akses modul di dalam tenant.",
    },
    status: {
      label: "Status undangan",
      section: "Anggota & akses",
    },
  },
  categories: {
    parentId: {
      label: "Kategori induk",
      relationPath: "/categories",
      section: "Struktur kategori",
      help: "Kosongkan jika kategori ini berada di level teratas.",
    },
    name: {
      section: "Struktur kategori",
      placeholder: "Contoh: Kopi Susu",
    },
  },
  expenses: {
    branchId: { section: "Dokumen biaya" },
    categoryId: {
      label: "Kategori biaya",
      relationPath: "/expense-categories",
      section: "Dokumen biaya",
      help: "Menggunakan kategori pengeluaran (expense-categories), bukan kategori produk.",
    },
    expenseNumber: {
      label: "Nomor biaya",
      format: "code",
      placeholder: "Kosongkan untuk auto (EXP-...)",
      section: "Dokumen biaya",
      help: "Opsional. Jika dikosongkan, nomor biaya dibuat otomatis oleh sistem.",
      required: false,
    },
    description: {
      label: "Deskripsi biaya",
      section: "Dokumen biaya",
      rows: 2,
      placeholder: "Contoh: Tagihan listrik & air November",
    },
    amount: {
      label: "Nilai biaya",
      format: "currency",
      prefix: "Rp",
      min: 0,
      step: "0.01",
      section: "Nilai & waktu",
    },
    spentAt: { section: "Nilai & waktu" },
    paymentMethod: { label: "Metode pembayaran", section: "Nilai & waktu" },
    status: { section: "Nilai & waktu" },
    vendorName: { label: "Nama vendor", section: "Catatan tambahan" },
    notes: { section: "Catatan tambahan", rows: 3 },
  },
  products: {
    sku: { section: "Identitas produk", placeholder: "Contoh: P-002" },
    name: { section: "Identitas produk" },
    categoryId: { section: "Identitas produk" },
    costPrice: {
      label: "Harga modal",
      format: "currency",
      prefix: "Rp",
      min: 0,
      section: "Harga",
    },
    salePrice: {
      label: "Harga jual",
      format: "currency",
      prefix: "Rp",
      min: 0,
      section: "Harga",
    },
    description: { section: "Deskripsi & status", rows: 3 },
    isActive: { section: "Deskripsi & status" },
    trackInventory: { section: "Deskripsi & status" },
    ingredients: {
      section: "Komposisi bahan",
      itemFields: [
        {
          name: "ingredientId",
          label: "Bahan",
          type: "relation",
          required: true,
          relationPath: "/ingredients",
        },
        {
          name: "quantity",
          label: "Jumlah (satuan dasar)",
          type: "number",
          required: true,
          format: "quantity",
        },
        {
          name: "validFrom",
          label: "Berlaku dari",
          type: "date",
          required: false,
        },
        {
          name: "validUntil",
          label: "Berlaku sampai",
          type: "date",
          required: false,
        },
      ],
    },
  },
  ingredients: {
    name: { section: "Identitas bahan" },
    sku: { section: "Identitas bahan" },
    baseUnitId: { section: "Identitas bahan" },
    reorderPoint: {
      label: "Batas order ulang",
      format: "quantity",
      section: "Kontrol stok",
    },
    targetStock: {
      label: "Stok target",
      format: "quantity",
      section: "Kontrol stok",
    },
    averageUnitCost: {
      label: "Biaya rata-rata per satuan",
      format: "currency",
      prefix: "Rp",
      section: "Kontrol stok",
    },
    shelfLifeDays: { section: "Kontrol stok", suffix: "hari" },
  },
  recipes: {
    productId: { section: "Komposisi" },
    ingredientId: { section: "Komposisi" },
    quantity: { format: "quantity", section: "Komposisi" },
    expectedYield: { format: "number", section: "Komposisi" },
    validFrom: { section: "Masa berlaku" },
    validUntil: { section: "Masa berlaku" },
  },
  locations: {
    branchId: { section: "Lokasi penyimpanan" },
    name: { section: "Lokasi penyimpanan" },
    isActive: { section: "Lokasi penyimpanan" },
  },
  suppliers: {
    name: { section: "Identitas pemasok" },
    contactName: { label: "Nama kontak", section: "Identitas pemasok" },
    phone: { format: "phone", section: "Kontak" },
    email: { format: "email", section: "Kontak" },
    address: { section: "Kontak", rows: 2 },
    notes: { section: "Catatan", rows: 3 },
    isActive: { section: "Catatan" },
  },
  "purchase-orders": {
    branchId: { section: "Dokumen pesanan" },
    supplierId: { section: "Dokumen pesanan" },
    orderNumber: {
      label: "Nomor PO",
      format: "code",
      section: "Dokumen pesanan",
      placeholder: "Contoh: PO-2026-0005",
    },
    status: { section: "Dokumen pesanan" },
    orderedAt: { section: "Jadwal" },
    expectedAt: { section: "Jadwal" },
    notes: { section: "Catatan", rows: 3 },
    lines: {
      label: "Item pembelian",
      section: "Item pembelian",
      itemFields: [
        {
          name: "ingredientId",
          label: "Bahan",
          type: "relation",
          required: true,
          relationPath: "/ingredients",
        },
        {
          name: "orderedQuantity",
          label: "Jumlah dipesan",
          type: "number",
          required: true,
          format: "quantity",
        },
        {
          name: "unitId",
          label: "Satuan",
          type: "relation",
          required: true,
          relationPath: "/units",
        },
        {
          name: "unitCost",
          label: "Biaya satuan",
          type: "number",
          required: true,
          format: "currency",
          prefix: "Rp",
        },
      ],
    },
  },
  units: {
    name: { section: "Data satuan", placeholder: "Contoh: Kilogram" },
    symbol: { section: "Data satuan", placeholder: "Contoh: kg" },
    dimension: { section: "Data satuan", defaultValue: "count" },
    isBase: { hidden: true, defaultValue: false },
  },
  "goods-receipts": {
    purchaseOrderId: {
      label: "Pesanan pembelian",
      section: "Referensi penerimaan",
      help: "Opsional. Pilih PO agar baris item dapat dicocokkan.",
    },
    branchId: { section: "Referensi penerimaan" },
    locationId: { section: "Referensi penerimaan" },
    receiptNumber: {
      label: "Nomor penerimaan",
      format: "code",
      section: "Referensi penerimaan",
      placeholder: "Contoh: GR-2026-0044",
    },
    status: { section: "Referensi penerimaan" },
    receivedAt: { section: "Referensi penerimaan" },
    notes: { section: "Catatan", rows: 3 },
    lines: {
      label: "Item diterima",
      section: "Item diterima",
      help: "Pilih baris PO untuk mengisi bahan, satuan, dan biaya secara otomatis.",
      itemFields: [
        {
          name: "purchaseOrderLineId",
          label: "Baris pesanan pembelian",
          type: "relation",
          required: false,
          relationPath: "/purchase-order-lines",
        },
        {
          name: "ingredientId",
          label: "Bahan",
          type: "relation",
          required: true,
          relationPath: "/ingredients",
        },
        {
          name: "ingredientLotId",
          label: "Lot bahan",
          type: "relation",
          required: false,
          relationPath: "/ingredient-lots",
        },
        {
          name: "receivedQuantity",
          label: "Jumlah diterima",
          type: "number",
          required: true,
          format: "quantity",
        },
        {
          name: "unitId",
          label: "Satuan",
          type: "relation",
          required: true,
          relationPath: "/units",
        },
        {
          name: "unitCost",
          label: "Biaya satuan",
          type: "number",
          required: true,
          format: "currency",
          prefix: "Rp",
        },
      ],
    },
  },
  sales: {
    branchId: { section: "Dokumen penjualan" },
    receiptNumber: {
      label: "Nomor transaksi",
      format: "code",
      section: "Dokumen penjualan",
      placeholder: "Contoh: INV-2026-1206",
    },
    status: { section: "Dokumen penjualan" },
    channel: { section: "Dokumen penjualan" },
    soldAt: { section: "Dokumen penjualan" },
    discountAmount: {
      label: "Diskon transaksi",
      format: "currency",
      prefix: "Rp",
      section: "Ringkasan nilai",
    },
    taxAmount: {
      label: "Pajak transaksi",
      format: "currency",
      prefix: "Rp",
      section: "Ringkasan nilai",
    },
    notes: { section: "Catatan", rows: 3 },
    lines: {
      label: "Item penjualan",
      section: "Item penjualan",
      itemFields: [
        {
          name: "productId",
          label: "Produk",
          type: "relation",
          required: true,
          relationPath: "/products",
        },
        { name: "quantity", label: "Jumlah", type: "number", required: true, format: "quantity" },
        {
          name: "unitPrice",
          label: "Harga satuan",
          type: "number",
          required: true,
          format: "currency",
          prefix: "Rp",
        },
        {
          name: "locationId",
          label: "Lokasi",
          type: "relation",
          required: false,
          relationPath: "/locations",
        },
        {
          name: "discountAmount",
          label: "Diskon",
          type: "number",
          required: false,
          format: "currency",
          prefix: "Rp",
        },
        {
          name: "taxAmount",
          label: "Pajak",
          type: "number",
          required: false,
          format: "currency",
          prefix: "Rp",
        },
        {
          name: "costAmount",
          label: "Nilai modal",
          type: "number",
          required: false,
          format: "currency",
          prefix: "Rp",
        },
      ],
    },
    payments: {
      label: "Pembayaran",
      section: "Pembayaran",
      itemFields: [
        { name: "method", label: "Metode", type: "select", required: true, options: [
          { value: "cash", label: "Tunai" },
          { value: "bank_transfer", label: "Transfer bank" },
          { value: "card", label: "Kartu" },
          { value: "e_wallet", label: "E-wallet" },
          { value: "other", label: "Lainnya" },
        ] },
        {
          name: "amount",
          label: "Nominal",
          type: "number",
          required: true,
          format: "currency",
          prefix: "Rp",
        },
        { name: "status", label: "Status", type: "select", required: true, options: [
          { value: "pending", label: "Tertunda" },
          { value: "settled", label: "Lunas" },
          { value: "failed", label: "Gagal" },
        ] },
        { name: "reference", label: "Referensi", type: "text", required: false },
        { name: "paidAt", label: "Waktu bayar", type: "datetime", required: false },
      ],
    },
  },
  "waste-events": {
    branchId: { section: "Dokumen limbah" },
    locationId: { section: "Dokumen limbah" },
    eventNumber: {
      label: "Nomor limbah",
      format: "code",
      section: "Dokumen limbah",
      placeholder: "Contoh: WST-2026-0035",
    },
    occurredAt: { section: "Dokumen limbah" },
    reason: { section: "Dokumen limbah" },
    status: { section: "Dokumen limbah" },
    notes: { section: "Catatan", rows: 3 },
    lines: {
      label: "Bahan terbuang",
      section: "Bahan terbuang",
      itemFields: [
        {
          name: "ingredientId",
          label: "Bahan",
          type: "relation",
          required: true,
          relationPath: "/ingredients",
        },
        { name: "quantity", label: "Jumlah", type: "number", required: true, format: "quantity" },
        {
          name: "unitId",
          label: "Satuan",
          type: "relation",
          required: true,
          relationPath: "/units",
        },
        {
          name: "estimatedUnitCost",
          label: "Estimasi biaya satuan",
          type: "number",
          required: true,
          format: "currency",
          prefix: "Rp",
        },
      ],
    },
  },
  "traceability-certifications": {
    supplierId: { section: "Dokumen sertifikasi" },
    certificationName: { section: "Dokumen sertifikasi" },
    certificateNumber: { format: "code", section: "Dokumen sertifikasi" },
    issuer: { section: "Dokumen sertifikasi" },
    issuedAt: { section: "Masa berlaku" },
    expiresAt: { section: "Masa berlaku" },
    documentUri: { label: "URL dokumen", format: "code", section: "Verifikasi" },
    verificationStatus: { section: "Verifikasi" },
    verificationNotes: { section: "Verifikasi", rows: 3 },
  },
  "traceability-batches": {
    branchId: { section: "Identitas batch" },
    productId: { section: "Identitas batch" },
    batchCode: { format: "code", section: "Identitas batch" },
    producedAt: { section: "Jadwal produksi" },
    expiresAt: { section: "Jadwal produksi" },
    quantity: { format: "number", section: "Jadwal produksi" },
    status: { section: "Jadwal produksi" },
  },
  "traceability-batch-ingredients": {
    batchId: { section: "Komposisi batch" },
    ingredientId: { section: "Komposisi batch" },
    ingredientLotId: {
      label: "Lot bahan",
      relationPath: "/ingredient-lots",
      section: "Komposisi batch",
      help: "Picker menampilkan kode lot, bahan, tanggal kedaluwarsa, dan sisa kuantitas.",
    },
    quantityUsed: { format: "quantity", section: "Komposisi batch" },
  },
  "inventory-movements": {},
  "inventory-balances": {},
};

/* ------------------------------------------------------------------ */
/* Field yang diganti total (form yang tadinya kosong / tidak jelas).  */
/* ------------------------------------------------------------------ */

const fieldReplacements: Record<string, ResourceField[]> = {
  "tenants-me": [
    {
      name: "name",
      label: "Nama usaha",
      type: "text",
      required: true,
      section: "Identitas usaha",
      placeholder: "Contoh: Omzetly Coffee",
      help: "Nama yang tampil di dashboard dan struk.",
    },
    {
      name: "legalName",
      label: "Nama legal",
      type: "text",
      section: "Identitas usaha",
      placeholder: "Contoh: PT Omzetly Rasa Nusantara",
      help: "Sesuai dokumen badan usaha.",
      fullWidth: true,
    },
    {
      name: "businessType",
      label: "Tipe bisnis",
      type: "select",
      required: true,
      section: "Identitas usaha",
      options: [
        { value: "F&B", label: "Makanan & minuman (F&B)" },
        { value: "Retail", label: "Retail" },
        { value: "Service", label: "Jasa" },
        { value: "Other", label: "Lainnya" },
      ],
    },
    {
      name: "timezone",
      label: "Zona waktu",
      type: "select",
      section: "Preferensi operasional",
      options: [
        { value: "Asia/Jakarta", label: "Asia/Jakarta (WIB)" },
        { value: "Asia/Makassar", label: "Asia/Makassar (WITA)" },
        { value: "Asia/Jayapura", label: "Asia/Jayapura (WIT)" },
      ],
    },
    {
      name: "currency",
      label: "Mata uang",
      type: "select",
      section: "Preferensi operasional",
      options: [
        { value: "IDR", label: "IDR — Rupiah Indonesia" },
        { value: "USD", label: "USD — US Dollar" },
        { value: "SGD", label: "SGD — Singapore Dollar" },
      ],
    },
  ],
  recommendations: [
    {
      name: "status",
      label: "Status tindak lanjut",
      type: "select",
      required: true,
      section: "Tindak lanjut rekomendasi",
      options: [
        { value: "new", label: "Baru — belum ditinjau" },
        { value: "accepted", label: "Diterima — akan dijalankan" },
        { value: "dismissed", label: "Diabaikan — tidak relevan" },
        { value: "completed", label: "Selesai — sudah dijalankan" },
        { value: "expired", label: "Kedaluwarsa — sudah tidak berlaku" },
      ],
      help: "Perubahan status akan disimpan ke backend saat form dikirim.",
    },
    {
      name: "feedback",
      label: "Catatan feedback",
      type: "textarea",
      section: "Tindak lanjut rekomendasi",
      rows: 4,
      placeholder: "Contoh: Sudah dibuatkan PO, tindakan dijalankan minggu ini…",
      help: "Opsional. Jelaskan alasan atau tindakan yang sudah dilakukan.",
      fullWidth: true,
    },
  ],
  "inventory-adjustments": [
    {
      name: "branchId",
      label: "Cabang",
      type: "relation",
      required: true,
      relationPath: "/branches",
      section: "Lokasi & bahan",
      help: "Cabang tempat penyesuaian stok dicatat.",
    },
    {
      name: "locationId",
      label: "Lokasi penyimpanan",
      type: "relation",
      required: true,
      relationPath: "/locations",
      section: "Lokasi & bahan",
    },
    {
      name: "ingredientId",
      label: "Bahan",
      type: "relation",
      required: true,
      relationPath: "/ingredients",
      section: "Lokasi & bahan",
      help: "Satuan mengikuti satuan dasar bahan yang dipilih.",
    },
    {
      name: "movementType",
      label: "Jenis penyesuaian",
      type: "select",
      required: true,
      options: MOVEMENT_OPTIONS,
      defaultValue: "adjustment_in",
      section: "Detail penyesuaian",
      help: "Gunakan adjustment_in untuk menambah dan adjustment_out untuk mengurangi.",
    },
    {
      name: "quantity",
      label: "Jumlah penyesuaian",
      type: "number",
      required: true,
      format: "quantity",
      step: "0.0001",
      section: "Detail penyesuaian",
      help: "Angka negatif akan mengurangi stok. Contoh: -5 atau 250.",
    },
    {
      name: "unitCost",
      label: "Biaya satuan",
      type: "number",
      format: "currency",
      prefix: "Rp",
      min: 0,
      step: "0.01",
      section: "Detail penyesuaian",
      help: "Opsional. Dipakai untuk menghitung nilai penyesuaian.",
    },
    {
      name: "occurredAt",
      label: "Waktu penyesuaian",
      type: "datetime",
      section: "Detail penyesuaian",
      help: "Kosongkan untuk memakai waktu saat penyesuaian disimpan.",
    },
    {
      name: "sourceType",
      label: "Sumber penyesuaian",
      type: "select",
      options: SOURCE_OPTIONS,
      defaultValue: "cycle_count",
      section: "Referensi & catatan",
    },
    {
      name: "notes",
      label: "Catatan",
      type: "textarea",
      rows: 3,
      section: "Referensi & catatan",
      placeholder: "Contoh: Selisih hasil stock opname rak belakang.",
      fullWidth: true,
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Perubahan format kolom tabel.                                       */
/* ------------------------------------------------------------------ */

const columnPatches: Record<string, Record<string, Partial<ResourceColumn>>> = {
  "reports-top-products": {
    units_sold: { label: "Unit terjual", format: "number" },
  },
  "reports-low-stock": {
    quantity_on_hand: { format: "quantity" },
    reorder_point: { format: "quantity" },
    target_stock: { format: "quantity" },
  },
  "reports-product-margin": {
    net_sales: { format: "currency" },
    cost_of_goods_sold: { format: "currency" },
    gross_profit: { format: "currency" },
  },
  "inventory-movements": {
    quantity_delta: { format: "quantity" },
  },
  "inventory-balances": {
    quantity_on_hand: { format: "quantity" },
  },
  recipes: {
    quantity: { format: "quantity" },
    expected_yield: { label: "Hasil yang diharapkan", format: "number" },
  },
  ingredients: {
    reorder_point: { label: "Batas order ulang", format: "quantity" },
    target_stock: { format: "quantity" },
  },
  "traceability-batches": {
    quantity: { format: "number" },
  },
  "traceability-batch-ingredients": {
    quantity_used: { format: "quantity" },
  },
};

const columnReplacements: Record<string, ResourceColumn[]> = {
  expenses: [
    { key: "expense_number", label: "Nomor biaya", format: "code" },
    { key: "description", label: "Deskripsi", format: "text" },
    {
      key: "category_id",
      label: "Kategori biaya",
      format: "text",
      relationPath: "/expense-categories",
    },
    { key: "amount", label: "Nilai biaya", format: "currency" },
    { key: "spent_at", label: "Waktu biaya", format: "date" },
    { key: "status", label: "Status", format: "badge" },
  ],
  "reports-daily": [
    { key: "business_date", label: "Tanggal", format: "date" },
    { key: "transaction_count", label: "Jumlah transaksi", format: "number" },
    { key: "net_sales", label: "Penjualan bersih", format: "currency" },
    {
      key: "estimated_waste_loss",
      label: "Estimasi kerugian limbah",
      format: "currency",
    },
  ],
  "reports-inventory-valuation": [
    { key: "ingredient_name", label: "Nama bahan", format: "text" },
    { key: "quantity_on_hand", label: "Stok tersedia", format: "quantity" },
    { key: "average_unit_cost", label: "Biaya rata-rata", format: "currency" },
    { key: "estimated_value", label: "Estimasi nilai", format: "currency" },
  ],
  recommendations: [
    { key: "recommendation_type", label: "Jenis", format: "badge" },
    { key: "status", label: "Status", format: "badge" },
    { key: "confidence", label: "Kepercayaan", format: "percentage" },
    { key: "priority", label: "Prioritas", format: "badge" },
    { key: "explanation", label: "Penjelasan", format: "text" },
  ],
};

/* ------------------------------------------------------------------ */
/* Resource tambahan: inventory-adjustments (POST-only di backend).    */
/* ------------------------------------------------------------------ */

const inventoryAdjustments: ResourceConfig = {
  key: "inventory-adjustments",
  label: "Penyesuaian Stok",
  description:
    "Catat penyesuaian stok manual hasil stock opname, barang rusak, atau koreksi pencatatan.",
  path: "/inventory/adjustments",
  kind: "crud",
  columns: [
    { key: "occurred_at", label: "Waktu", format: "date" },
    {
      key: "ingredient_id",
      label: "Bahan",
      format: "text",
      relationPath: "/ingredients",
    },
    {
      key: "location_id",
      label: "Lokasi",
      format: "text",
      relationPath: "/locations",
    },
    { key: "movement_type", label: "Jenis", format: "badge" },
    { key: "quantity", label: "Jumlah", format: "quantity" },
    { key: "unit_cost", label: "Biaya satuan", format: "currency" },
    { key: "notes", label: "Catatan", format: "text" },
  ],
  fields: fieldReplacements["inventory-adjustments"],
  supports: { create: true, edit: false, remove: false, detail: true },
};

/* ------------------------------------------------------------------ */
/* Penerapan patch                                                     */
/* ------------------------------------------------------------------ */

function mergeField(base: ResourceField, patch: Partial<ResourceField>): ResourceField {
  const next: ResourceField = { ...base, ...patch };
  if (patch.itemFields) {
    next.itemFields = patch.itemFields.map((item) => {
      const baseItem = base.itemFields?.find((candidate) => candidate.name === item.name);
      return baseItem ? { ...baseItem, ...item } : item;
    });
  }
  return next;
}

function applyFields(key: string, base: ResourceField[]): ResourceField[] {
  const replacement = fieldReplacements[key];
  const patches = fieldPatches[key];
  const source = replacement ?? base;
  if (!patches) return source;
  return source.map((field) => {
    const patch = patches[field.name];
    return patch ? mergeField(field, patch) : field;
  });
}

function applyColumns(key: string, base: ResourceColumn[]): ResourceColumn[] {
  const replacement = columnReplacements[key];
  const patches = columnPatches[key];
  const source = replacement ?? base;
  if (!patches) return source;
  return source.map((column) => {
    const patch = patches[column.key];
    return patch ? { ...column, ...patch } : column;
  });
}

export const extraResources: ResourceConfig[] = [inventoryAdjustments];

export function applyResourceOverrides(resources: ResourceConfig[]): ResourceConfig[] {
  return resources.map((config) => ({
    ...config,
    fields: applyFields(config.key, config.fields),
    columns: applyColumns(config.key, config.columns),
    supports: {
      ...config.supports,
      // Detail view selalu tersedia agar semua baris bisa diperiksa.
      detail: true,
    },
  }));
}
