import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SPEC = path.resolve(ROOT, '../service_omzetly/docs/openapi.json');
const OUT = path.resolve(ROOT, 'lib/modules/generated.ts');

const spec = JSON.parse(readFileSync(SPEC, 'utf8'));

const labels = {
  '/branches': 'Cabang',
  '/memberships': 'Keanggotaan',
  '/units': 'Satuan',
  '/unit-conversions': 'Konversi Satuan',
  '/categories': 'Kategori',
  '/products': 'Produk',
  '/ingredients': 'Bahan Baku',
  '/recipes': 'Resep',
  '/locations': 'Lokasi',
  '/suppliers': 'Pemasok',
  '/purchase-orders': 'Pesanan Pembelian',
  '/goods-receipts': 'Penerimaan Barang',
  '/sales': 'Penjualan',
  '/expense-categories': 'Kategori Biaya',
  '/expenses': 'Biaya',
  '/waste-events': 'Limbah',
  '/inventory/adjustments': 'Penyesuaian Stok',
  '/traceability/certifications': 'Sertifikasi',
  '/traceability/batches': 'Batch Produksi',
  '/traceability/batch-ingredients': 'Komposisi Batch',
  '/traceability/qr-tokens': 'Token QR',
  '/tenants/me': 'Profil Tenant',
  '/tenants/members': 'Anggota Tenant',
  '/inventory/movements': 'Mutasi Stok',
  '/inventory/balances': 'Saldo Stok',
  '/reports/daily': 'Laporan Harian',
  '/reports/product-margin': 'Margin Produk',
  '/reports/top-products': 'Produk Terlaris',
  '/reports/inventory-valuation': 'Valuasi Stok',
  '/reports/low-stock': 'Stok Menipis',
  '/forecasts/runs': 'Riwayat Peramalan',
  '/recommendations': 'Rekomendasi',
  '/audit-log': 'Log Audit',
};

const descriptions = {
  '/tenants/me': 'Informasi tenant aktif, tipe bisnis, dan status.',
  '/tenants/members': 'Anggota tim yang memiliki akses ke tenant ini.',
  '/memberships': 'Atur anggota tim, peran, dan status keanggotaan.',
  '/branches': 'Cabang usaha, kode, kontak, dan status aktif.',
  '/units': 'Satuan ukur untuk bahan dan produk.',
  '/unit-conversions': 'Konversi antar satuan, misalnya gram ke kilogram.',
  '/categories': 'Kategori produk untuk mengelompokkan menu.',
  '/products': 'Produk jualan, harga, dan pengaturan stok.',
  '/ingredients': 'Bahan baku, satuan dasar, dan batas stok.',
  '/recipes': 'Komposisi bahan untuk setiap produk.',
  '/locations': 'Lokasi penyimpanan stok di setiap cabang.',
  '/suppliers': 'Pemasok bahan baku dan kontak mereka.',
  '/expense-categories': 'Kategori untuk mengelompokkan biaya operasional.',
  '/expenses': 'Catat biaya operasional dan status pembayarannya.',
  '/purchase-orders': 'Buat dan pantau pesanan pembelian bahan.',
  '/goods-receipts': 'Catat barang datang dan tambah stok.',
  '/sales': 'Catat transaksi penjualan beserta item dan pembayaran.',
  '/waste-events': 'Catat bahan terbuang, rusak, atau kedaluwarsa.',
  '/inventory/movements': 'Riwayat perubahan stok dari transaksi dan penyesuaian.',
  '/inventory/balances': 'Posisi stok terkini per bahan dan lokasi.',
  '/reports/daily': 'Ringkasan penjualan, biaya, dan limbah per hari.',
  '/reports/product-margin': 'Margin dan profitabilitas setiap produk.',
  '/reports/top-products': 'Produk dengan penjualan terbaik.',
  '/reports/inventory-valuation': 'Nilai persediaan berdasarkan biaya rata-rata.',
  '/reports/low-stock': 'Bahan yang sudah menyentuh batas stok minimum.',
  '/forecasts/runs': 'Riwayat perhitungan peramalan permintaan.',
  '/recommendations': 'Saran restock dan tindakan berdasarkan peramalan.',
  '/traceability/certifications': 'Sertifikasi dan dokumen pemasok.',
  '/traceability/batches': 'Batch produksi dan masa simpannya.',
  '/traceability/batch-ingredients': 'Bahan dan lot yang dipakai dalam batch.',
  '/traceability/qr-tokens': 'Token QR untuk melacak batch produk.',
  '/audit-log': 'Jejak aktivitas perubahan data di tenant.',
};

const fieldLabels = {
  id: 'ID',
  name: 'Nama',
  sku: 'SKU',
  code: 'Kode',
  symbol: 'Simbol',
  dimension: 'Dimensi',
  description: 'Deskripsi',
  notes: 'Catatan',
  status: 'Status',
  role: 'Peran',
  channel: 'Saluran',
  reason: 'Alasan',
  method: 'Metode',
  confidence: 'Kepercayaan',
  explanation: 'Penjelasan',
  action: 'Aksi',
  email: 'Email',
  password: 'Password',
  phone: 'Telepon',
  address: 'Alamat',
  timezone: 'Zona waktu',
  legalName: 'Nama legal',
  legal_name: 'Nama legal',
  businessType: 'Tipe bisnis',
  business_type: 'Tipe bisnis',
  displayName: 'Nama tampilan',
  display_name: 'Nama anggota',
  joined_at: 'Bergabung',
  tenantId: 'Tenant',
  tenant_id: 'Tenant',
  userId: 'Anggota',
  user_id: 'Anggota',
  categoryId: 'Kategori',
  category_id: 'Kategori',
  parentId: 'Kategori induk',
  parent_id: 'Kategori induk',
  branchId: 'Cabang',
  branch_id: 'Cabang',
  productId: 'Produk',
  product_id: 'Produk',
  ingredientId: 'Bahan',
  ingredient_id: 'Bahan',
  locationId: 'Lokasi',
  location_id: 'Lokasi',
  supplierId: 'Supplier',
  supplier_id: 'Supplier',
  unitId: 'Satuan',
  unit_id: 'Satuan',
  baseUnitId: 'Satuan dasar',
  base_unit_id: 'Satuan dasar',
  fromUnitId: 'Satuan asal',
  from_unit_id: 'Satuan asal',
  toUnitId: 'Satuan tujuan',
  to_unit_id: 'Satuan tujuan',
  recipeId: 'Resep',
  recipe_id: 'Resep',
  expenseCategoryId: 'Kategori biaya',
  expense_category_id: 'Kategori biaya',
  purchaseOrderId: 'Purchase order',
  purchase_order_id: 'Purchase order',
  purchaseOrderLineId: 'Baris purchase order',
  purchase_order_line_id: 'Baris purchase order',
  batchId: 'Batch',
  batch_id: 'Batch',
  ingredientLotId: 'Lot bahan',
  ingredient_lot_id: 'Lot bahan',
  salePrice: 'Harga jual',
  sale_price: 'Harga jual',
  costPrice: 'Harga modal',
  cost_price: 'Harga modal',
  isActive: 'Aktif',
  is_active: 'Aktif',
  isBase: 'Satuan dasar',
  is_base: 'Satuan dasar',
  trackInventory: 'Lacak stok',
  track_inventory: 'Lacak stok',
  reorderPoint: 'Titik order ulang',
  reorder_point: 'Titik order ulang',
  targetStock: 'Stok target',
  target_stock: 'Stok target',
  averageUnitCost: 'Biaya rata-rata',
  average_unit_cost: 'Biaya rata-rata',
  shelfLifeDays: 'Masa simpan (hari)',
  shelf_life_days: 'Masa simpan (hari)',
  quantityOnHand: 'Stok tersedia',
  quantity_on_hand: 'Stok tersedia',
  quantityDelta: 'Perubahan stok',
  quantity_delta: 'Perubahan stok',
  movementType: 'Jenis mutasi',
  movement_type: 'Jenis mutasi',
  quantity: 'Jumlah',
  amount: 'Jumlah',
  totalAmount: 'Total',
  total_amount: 'Total',
  subtotal: 'Subtotal',
  discountAmount: 'Diskon',
  discount_amount: 'Diskon',
  taxAmount: 'Pajak',
  tax_amount: 'Pajak',
  unitPrice: 'Harga satuan',
  unit_price: 'Harga satuan',
  unitCost: 'Biaya satuan',
  unit_cost: 'Biaya satuan',
  estimatedUnitCost: 'Estimasi biaya satuan',
  estimated_unit_cost: 'Estimasi biaya satuan',
  costAmount: 'Nilai modal',
  cost_amount: 'Nilai modal',
  orderedQuantity: 'Jumlah dipesan',
  ordered_quantity: 'Jumlah dipesan',
  receivedQuantity: 'Jumlah diterima',
  received_quantity: 'Jumlah diterima',
  quantityUsed: 'Jumlah dipakai',
  quantity_used: 'Jumlah dipakai',
  expectedYield: 'Hasil yang diharapkan',
  expected_yield: 'Hasil yang diharapkan',
  validFrom: 'Berlaku dari',
  valid_from: 'Berlaku dari',
  validUntil: 'Berlaku sampai',
  valid_until: 'Berlaku sampai',
  factor: 'Faktor konversi',
  lines: 'Item transaksi',
  payments: 'Pembayaran',
  reference: 'Referensi',
  soldAt: 'Waktu jual',
  sold_at: 'Waktu jual',
  orderedAt: 'Waktu pesan',
  ordered_at: 'Waktu pesan',
  expectedAt: 'Perkiraan tiba',
  expected_at: 'Perkiraan tiba',
  receivedAt: 'Waktu terima',
  received_at: 'Waktu terima',
  spentAt: 'Waktu biaya',
  spent_at: 'Waktu biaya',
  occurredAt: 'Waktu kejadian',
  occurred_at: 'Waktu kejadian',
  producedAt: 'Waktu produksi',
  produced_at: 'Waktu produksi',
  expiresAt: 'Kedaluwarsa',
  expires_at: 'Kedaluwarsa',
  issuedAt: 'Tanggal terbit',
  issued_at: 'Tanggal terbit',
  paidAt: 'Waktu bayar',
  paid_at: 'Waktu bayar',
  generatedAt: 'Waktu dibuat',
  generated_at: 'Waktu dibuat',
  createdAt: 'Dibuat',
  created_at: 'Dibuat',
  updatedAt: 'Diperbarui',
  updated_at: 'Diperbarui',
  businessDate: 'Tanggal',
  business_date: 'Tanggal',
  receiptNumber: 'Nomor transaksi',
  receipt_number: 'Nomor transaksi',
  orderNumber: 'Nomor PO',
  order_number: 'Nomor PO',
  eventNumber: 'Nomor limbah',
  event_number: 'Nomor limbah',
  expenseNumber: 'Nomor biaya',
  expense_number: 'Nomor biaya',
  certificateNumber: 'Nomor sertifikat',
  certificate_number: 'Nomor sertifikat',
  certificationName: 'Nama sertifikasi',
  certification_name: 'Nama sertifikasi',
  batchCode: 'Kode batch',
  batch_code: 'Kode batch',
  issuer: 'Penerbit',
  documentUri: 'URL dokumen',
  document_uri: 'URL dokumen',
  verificationStatus: 'Status verifikasi',
  verification_status: 'Status verifikasi',
  verificationNotes: 'Catatan verifikasi',
  verification_notes: 'Catatan verifikasi',
  items_summary: 'Produk',
  ingredients_summary: 'Bahan',
  item_count: 'Jumlah item',
  payment_methods: 'Pembayaran',
  channel_label: 'Saluran',
  transactionCount: 'Jumlah transaksi',
  transaction_count: 'Jumlah transaksi',
  netSales: 'Penjualan bersih',
  net_sales: 'Penjualan bersih',
  estimatedWasteLoss: 'Estimasi kerugian waste',
  estimated_waste_loss: 'Estimasi kerugian waste',
  productNameSnapshot: 'Nama produk',
  product_name_snapshot: 'Nama produk',
  costOfGoodsSold: 'Harga pokok penjualan',
  cost_of_goods_sold: 'Harga pokok penjualan',
  grossProfit: 'Laba kotor',
  gross_profit: 'Laba kotor',
  unitsSold: 'Unit terjual',
  units_sold: 'Unit terjual',
  ingredientName: 'Nama bahan',
  ingredient_name: 'Nama bahan',
  baseUnit: 'Satuan dasar',
  base_unit: 'Satuan dasar',
  estimatedValue: 'Estimasi nilai',
  estimated_value: 'Estimasi nilai',
  recommendationType: 'Jenis rekomendasi',
  recommendation_type: 'Jenis rekomendasi',
  modelName: 'Nama model',
  model_name: 'Nama model',
  entityTable: 'Tabel entitas',
  entity_table: 'Tabel entitas',
  entityId: 'ID entitas',
  entity_id: 'ID entitas',
  sourceType: 'Sumber',
  source_type: 'Sumber',
  sourceId: 'ID sumber',
  source_id: 'ID sumber',
};

const lineLabels = {
  SaleRequest: 'Item penjualan',
  PurchaseOrderRequest: 'Item pembelian',
  GoodsReceiptRequest: 'Item penerimaan',
  WasteEventRequest: 'Item limbah',
};

const customFields = {
  ProductRequest: [
    {
      name: 'ingredients',
      label: 'Bahan produk (satuan dasar)',
      type: 'json',
      required: false,
      jsonType: 'array',
      sendEmpty: true,
      itemFields: [
        {
          name: 'ingredientId',
          label: 'Bahan',
          type: 'relation',
          required: true,
          relationPath: '/ingredients',
        },
        { name: 'quantity', label: 'Jumlah (satuan dasar)', type: 'number', required: true },
        { name: 'validFrom', label: 'Berlaku dari', type: 'date', required: false },
        { name: 'validUntil', label: 'Berlaku sampai', type: 'date', required: false },
      ],
    },
  ],
  SaleRequest: [
    {
      name: 'lines',
      label: 'Item penjualan',
      type: 'json',
      required: true,
      jsonType: 'array',
      sendEmpty: false,
      minItems: 1,
      itemFields: [
        {
          name: 'productId',
          label: 'Produk',
          type: 'relation',
          required: true,
          relationPath: '/products',
        },
        {
          name: 'quantity',
          label: 'Jumlah',
          type: 'number',
          required: true,
        },
        {
          name: 'unitPrice',
          label: 'Harga satuan',
          type: 'number',
          required: true,
        },
        {
          name: 'locationId',
          label: 'Lokasi',
          type: 'relation',
          required: false,
          relationPath: '/locations',
        },
        {
          name: 'discountAmount',
          label: 'Diskon',
          type: 'number',
          required: false,
        },
        {
          name: 'taxAmount',
          label: 'Pajak',
          type: 'number',
          required: false,
        },
        {
          name: 'calculationMethod',
          label: 'Metode perhitungan',
          type: 'select',
          required: false,
          enum: [
            { value: 'remaining', label: 'Sisa stok' },
            { value: 'sold', label: 'Terjual' },
          ],
        },
      ],
    },
  ],
};

const relations = {
  branchId: '/branches',
  categoryId: '/categories',
  productId: '/products',
  ingredientId: '/ingredients',
  locationId: '/locations',
  supplierId: '/suppliers',
  unitId: '/units',
  baseUnitId: '/units',
  fromUnitId: '/units',
  toUnitId: '/units',
  recipeId: '/recipes',
  expenseCategoryId: '/expense-categories',
  purchaseOrderId: '/purchase-orders',
  batchId: '/traceability/batches',
};

const itemRelations = {
  productId: '/products',
  ingredientId: '/ingredients',
  locationId: '/locations',
  unitId: '/units',
  supplierId: '/suppliers',
  batchId: '/traceability/batches',
};

const columnRelations = {
  branch_id: '/branches',
  category_id: '/categories',
  parent_id: '/categories',
  product_id: '/products',
  ingredient_id: '/ingredients',
  location_id: '/locations',
  supplier_id: '/suppliers',
  unit_id: '/units',
  base_unit_id: '/units',
  from_unit_id: '/units',
  to_unit_id: '/units',
  purchase_order_id: '/purchase-orders',
  batch_id: '/traceability/batches',
  expense_category_id: '/expense-categories',
};

function snakeCase(value) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[-\s]+/g, '_')
    .toLowerCase();
}

const moneyKeys = /(price|amount|total|subtotal|cost|sales|expense|valuation|profit)/i;
const dateKeys = /(at$|date$|time$|_at$|_date$)/i;
const longKeys = /(description|notes|address|payload)/i;
const shortKeys =
  /^(name|code|sku|symbol|email|phone|contactName|vendorName|legalName|certificationName|certificateNumber|receiptNumber|orderNumber|eventNumber|expenseNumber|batchCode|issuer|timezone|documentUri|displayName|display_name)$/;

const enumLabels = {
  true: 'Aktif',
  false: 'Nonaktif',
  accepted: 'Diterima',
  active: 'Aktif',
  adjustment_in: 'Penyesuaian masuk',
  adjustment_out: 'Penyesuaian keluar',
  admin: 'Admin',
  bank_transfer: 'Transfer bank',
  cancelled: 'Dibatalkan',
  card: 'Kartu',
  cash: 'Tunai',
  cashier: 'Kasir',
  completed: 'Selesai',
  count: 'Jumlah',
  damage: 'Rusak',
  dismissed: 'Diabaikan',
  draft: 'Draft',
  e_wallet: 'E-wallet',
  expired: 'Kedaluwarsa',
  failed: 'Gagal',
  in_store: 'Di toko',
  inventory_staff: 'Staf gudang',
  invited: 'Diundang',
  length: 'Panjang',
  manager: 'Manajer',
  manual: 'Manual',
  mass: 'Massa',
  moving_average: 'Rata-rata bergerak',
  new: 'Baru',
  online: 'Online',
  opening: 'Saldo awal',
  ordered: 'Dipesan',
  other: 'Lainnya',
  overproduction: 'Kelebihan produksi',
  owner: 'Pemilik',
  partially_received: 'Diterima sebagian',
  pending: 'Tertunda',
  posted: 'Diposting',
  purchase_receipt: 'Penerimaan pembelian',
  quality_issue: 'Masalah kualitas',
  recalled: 'Ditarik',
  received: 'Diterima',
  refunded: 'Refund',
  rejected: 'Ditolak',
  released: 'Dilepas',
  return_in: 'Retur masuk',
  sale_consumption: 'Pemakaian penjualan',
  remaining: 'Sisa stok',
  sold: 'Terjual',
  seasonal: 'Musiman',
  settled: 'Lunas',
  spoilage: 'Rusak',
  transfer_in: 'Transfer masuk',
  transfer_out: 'Transfer keluar',
  unverified: 'Belum diverifikasi',
  verified: 'Terverifikasi',
  viewer: 'Pengamat',
  volume: 'Volume',
  waste: 'Limbah',
  weighted_average: 'Rata-rata tertimbang',
};

function humanize(value) {
  if (fieldLabels[value]) return fieldLabels[value];
  return value
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, (c) => c.toUpperCase());
}

function keyFromPath(path) {
  return path.replace(/^\//, '').replace(/\/$/, '').replace(/\//g, '-');
}

function schemaOf(name) {
  return spec.components.schemas[name];
}

function typeOfField(name, property, required, relationPath) {
  if (property.enum) {
    return {
      type: 'select',
      options: property.enum.map((value) => ({
        value: String(value),
        label: enumLabels[String(value)] ?? humanize(String(value)),
      })),
      required,
    };
  }
  if (property.type === 'boolean') return { type: 'boolean', required };
  if (property.type === 'array' || property.type === 'object') {
    return { type: 'json', required, jsonType: property.type, example: property.example };
  }
  if (property.format === 'uuid') {
    return { type: 'relation', required, relationPath: relationPath ?? relations[name] };
  }
  if (property.format === 'date') return { type: 'date', required };
  if (property.format === 'date-time') return { type: 'datetime', required };
  if (property.type === 'number' || property.type === 'integer' || property.pattern) {
    return { type: 'number', required };
  }
  if (!shortKeys.test(name) && (longKeys.test(name) || (property.maxLength ?? 0) > 200)) {
    return { type: 'textarea', required };
  }
  return { type: 'text', required };
}

function buildItemFields(schema) {
  if (!schema?.properties) return [];
  const required = new Set(schema.required ?? []);
  return Object.entries(schema.properties).map(([name, property]) => ({
    name,
    label: humanize(name),
    ...typeOfField(name, property, required.has(name), itemRelations[name]),
    ...(property.default !== undefined ? { defaultValue: property.default } : {}),
  }));
}

function buildFields(schemaName) {
  const schema = schemaOf(schemaName);
  if (!schema?.properties) return [];
  const required = new Set(schema.required ?? []);
  const fields = Object.entries(schema.properties).map(([name, property]) => {
    const field = {
      name,
      label: humanize(name),
      ...typeOfField(name, property, required.has(name)),
      ...(property.default !== undefined ? { defaultValue: property.default } : {}),
    };
    if (name === 'lines' && lineLabels[schemaName]) {
      field.label = lineLabels[schemaName];
    }
    if (property.type === 'array' && property.items?.properties) {
      field.itemFields = buildItemFields(property.items);
      if (property.minItems !== undefined) field.minItems = property.minItems;
    }
    return field;
  });
  for (const extra of customFields[schemaName] ?? []) {
    if (!fields.some((field) => field.name === extra.name)) {
      fields.push({ ...extra });
    }
  }
  return fields;
}

function buildColumns(path, schemaName) {
  const preferred = {
    '/branches': ['name', 'code', 'phone', 'is_active'],
    '/memberships': ['display_name', 'email', 'role', 'status', 'joined_at'],
    '/units': ['name', 'symbol', 'dimension', 'is_base'],
    '/unit-conversions': ['from_unit_id', 'to_unit_id', 'factor'],
    '/categories': ['name', 'parent_id'],
    '/products': [
      'name',
      'sku',
      'cost_price',
      'sale_price',
      'ingredients_summary',
      'is_active',
    ],
    '/ingredients': ['name', 'sku', 'reorder_point', 'target_stock'],
    '/recipes': ['product_id', 'ingredient_id', 'quantity', 'expected_yield', 'valid_from'],
    '/locations': ['name', 'branch_id', 'is_active'],
    '/suppliers': ['name', 'phone', 'email', 'is_active'],
    '/expense-categories': ['name'],
    '/expenses': ['expense_number', 'description', 'amount', 'spent_at', 'status'],
    '/purchase-orders': ['order_number', 'status', 'ordered_at', 'expected_at'],
    '/goods-receipts': ['receipt_number', 'received_at', 'status', 'location_id'],
    '/sales': [
      'receipt_number',
      'items_summary',
      'status',
      'payment_methods',
      'sold_at',
      'total_amount',
    ],
    '/waste-events': ['event_number', 'reason', 'occurred_at', 'status'],
    '/traceability/certifications': ['supplier_id', 'certification_name', 'certificate_number', 'verification_status', 'expires_at'],
    '/traceability/batches': ['batch_code', 'product_id', 'produced_at', 'quantity', 'status'],
    '/traceability/batch-ingredients': ['batch_id', 'ingredient_id', 'ingredient_lot_id', 'quantity_used'],
    '/traceability/qr-tokens': ['batch_id', 'is_active', 'created_at'],
  };

  const schema = schemaOf(schemaName);
  const props = schema?.properties ?? {};
  const fallback = ['id', ...Object.keys(props).map(snakeCase).slice(0, 4)];
  const names = preferred[path] ?? fallback;

  return names.slice(0, path === '/sales' || path === '/products' ? 6 : 5).map((name) => {
    let format = 'text';
    if (name === 'id') format = 'mono';
    else if (moneyKeys.test(name)) format = 'currency';
    else if (dateKeys.test(name)) format = 'date';
    else if (name.startsWith('is_')) format = 'badge';
    else if (['status', 'channel', 'role', 'dimension', 'type', 'reason', 'verification_status'].includes(name)) format = 'badge';
    return {
      key: name,
      label: humanize(name),
      format,
      ...(columnRelations[name] ? { relationPath: columnRelations[name] } : {}),
    };
  });
}

const viewConfigs = {
  '/tenants/me': ['name', 'legal_name', 'business_type', 'status'],
  '/tenants/members': ['display_name', 'email', 'role', 'status'],
  '/inventory/movements': ['occurred_at', 'movement_type', 'quantity_delta', 'ingredient_id'],
  '/inventory/balances': ['ingredient_id', 'quantity_on_hand', 'location_id', 'updated_at'],
  '/reports/daily': ['business_date', 'transaction_count', 'net_sales', 'estimated_waste_loss'],
  '/reports/product-margin': ['product_name_snapshot', 'net_sales', 'cost_of_goods_sold', 'gross_profit'],
  '/reports/top-products': ['product_name_snapshot', 'units_sold', 'net_sales', 'gross_profit'],
  '/reports/inventory-valuation': ['ingredient_name', 'quantity_on_hand', 'average_unit_cost', 'estimated_value'],
  '/reports/low-stock': ['name', 'quantity_on_hand', 'reorder_point', 'target_stock'],
  '/forecasts/runs': ['generated_at', 'status', 'method', 'model_name'],
  '/recommendations': ['recommendation_type', 'status', 'confidence', 'explanation'],
  '/audit-log': ['occurred_at', 'action', 'entity_table', 'entity_id'],
};

const resources = [];

for (const [path, methods] of Object.entries(spec.paths)) {
  if (path.includes('{') || path.startsWith('/auth') || path.startsWith('/public')) continue;
  if (path === '/health' || path === '/ready') continue;

  const get = methods.get;
  const post = methods.post;
  const idPath = `${path}/{id}`;
  const patch = spec.paths[idPath]?.patch;
  const del = spec.paths[idPath]?.delete;

  const isCrud = Boolean(get && post);
  const isView = Boolean(get) && Boolean(viewConfigs[path]);
  if (!isCrud && !isView) continue;

  let schemaName = null;
  const requestRef = post?.requestBody?.content?.['application/json']?.schema?.$ref;
  if (requestRef) schemaName = requestRef.split('/').pop();

  const columns = isView
    ? viewConfigs[path].map((name) => ({
        key: name,
        label: humanize(name),
        format: moneyKeys.test(name)
          ? 'currency'
          : dateKeys.test(name)
            ? 'date'
            : name === 'id'
              ? 'mono'
              : ['status', 'role', 'type', 'dimension'].includes(name)
                ? 'badge'
                : 'text',
        ...(columnRelations[name] ? { relationPath: columnRelations[name] } : {}),
      }))
    : buildColumns(path, schemaName);

  resources.push({
    key: keyFromPath(path),
    label: labels[path] ?? humanize(path.split('/').filter(Boolean).pop()),
    description:
      descriptions[path] ??
      get.summary ??
      `${labels[path] ?? humanize(path)} data`,
    path,
    kind: isCrud ? 'crud' : 'view',
    columns,
    fields: isCrud ? buildFields(schemaName) : [],
    supports: {
      create: Boolean(post),
      edit: Boolean(patch),
      remove: Boolean(del),
      detail: Boolean(spec.paths[idPath]?.get),
    },
  });
}

const output = `// Generated from service_omzetly/docs/openapi.json — do not edit manually.\nimport type { ResourceConfig } from "./types";\n\nexport const resources: ResourceConfig[] = ${JSON.stringify(resources, null, 2)};\n\nexport const resourceByKey = new Map(resources.map((resource) => [resource.key, resource]));\n`;

writeFileSync(OUT, output);
console.log(`Generated ${resources.length} resources -> ${OUT}`);
