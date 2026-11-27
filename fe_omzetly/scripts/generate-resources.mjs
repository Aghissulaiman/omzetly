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
  '/ingredients': 'Ingredient',
  '/recipes': 'Resep',
  '/locations': 'Lokasi',
  '/suppliers': 'Supplier',
  '/purchase-orders': 'Purchase Order',
  '/goods-receipts': 'Penerimaan Barang',
  '/sales': 'Penjualan',
  '/expense-categories': 'Kategori Biaya',
  '/expenses': 'Biaya',
  '/waste-events': 'Waste',
  '/inventory/adjustments': 'Penyesuaian Stok',
  '/traceability/certifications': 'Sertifikasi',
  '/traceability/batches': 'Batch',
  '/traceability/batch-ingredients': 'Komposisi Batch',
  '/traceability/qr-tokens': 'QR Token',
  '/audit-log': 'Audit Log',
  '/tenants/me': 'Profil Tenant',
  '/tenants/members': 'Anggota Tenant',
  '/inventory/movements': 'Mutasi Stok',
  '/inventory/balances': 'Saldo Stok',
  '/reports/daily': 'Laporan Harian',
  '/reports/product-margin': 'Margin Produk',
  '/reports/top-products': 'Produk Terlaris',
  '/reports/inventory-valuation': 'Valuasi Stok',
  '/reports/low-stock': 'Stok Menipis',
  '/forecasts/runs': 'Riwayat Forecast',
  '/recommendations': 'Rekomendasi',
  '/audit-log': 'Audit Log',
};

const fieldLabels = {
  sku: 'SKU',
  name: 'Nama',
  displayName: 'Nama tampilan',
  categoryId: 'Kategori',
  branchId: 'Cabang',
  productId: 'Produk',
  ingredientId: 'Ingredient',
  locationId: 'Lokasi',
  supplierId: 'Supplier',
  unitId: 'Satuan',
  baseUnitId: 'Satuan dasar',
  fromUnitId: 'Satuan asal',
  toUnitId: 'Satuan tujuan',
  recipeId: 'Resep',
  expenseCategoryId: 'Kategori biaya',
  purchaseOrderId: 'Purchase order',
  batchId: 'Batch',
  tenantId: 'Tenant',
  email: 'Email',
  password: 'Password',
  phone: 'Telepon',
  code: 'Kode',
  symbol: 'Simbol',
  dimension: 'Dimensi',
  salePrice: 'Harga jual',
  costPrice: 'Harga modal',
  quantity: 'Jumlah',
  amount: 'Jumlah',
  totalAmount: 'Total',
  subtotal: 'Subtotal',
  discountAmount: 'Diskon',
  taxAmount: 'Pajak',
  unitPrice: 'Harga satuan',
  reorderPoint: 'Titik order ulang',
  targetStock: 'Stok target',
  soldAt: 'Waktu jual',
  businessDate: 'Tanggal',
  status: 'Status',
  role: 'Role',
  isActive: 'Aktif',
  isBase: 'Satuan dasar',
  trackInventory: 'Lacak stok',
  description: 'Deskripsi',
  notes: 'Catatan',
  lines: 'Item penjualan',
  payments: 'Pembayaran',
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

const moneyKeys = /(price|amount|total|subtotal|cost|sales|expense|valuation|profit)/i;
const dateKeys = /(at$|date$|time$|_at$|_date$)/i;
const longKeys = /(description|notes|address|payload)/i;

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

function typeOfField(name, property, required) {
  if (property.enum) {
    return {
      type: 'select',
      options: property.enum.map((value) => ({ value: String(value), label: humanize(String(value)) })),
      required,
    };
  }
  if (property.type === 'boolean') return { type: 'boolean', required };
  if (property.type === 'array' || property.type === 'object') {
    return { type: 'json', required, jsonType: property.type, example: property.example };
  }
  if (property.format === 'uuid') {
    return { type: 'relation', required, relationPath: relations[name] };
  }
  if (property.format === 'date-time' || property.format === 'date') {
    return { type: 'datetime', required };
  }
  if (property.type === 'number' || property.type === 'integer' || property.pattern) {
    return { type: 'number', required };
  }
  if (longKeys.test(name) || (property.maxLength ?? 0) > 120) {
    return { type: 'textarea', required };
  }
  return { type: 'text', required };
}

function buildFields(schemaName) {
  const schema = schemaOf(schemaName);
  if (!schema?.properties) return [];
  const required = new Set(schema.required ?? []);
  return Object.entries(schema.properties).map(([name, property]) => ({
    name,
    label: humanize(name),
    ...typeOfField(name, property, required.has(name)),
  }));
}

function buildColumns(path, schemaName) {
  const preferred = {
    '/branches': ['name', 'code', 'is_active'],
    '/units': ['name', 'symbol', 'dimension', 'is_base'],
    '/categories': ['name', 'code'],
    '/products': ['name', 'sku', 'sale_price', 'is_active'],
    '/ingredients': ['name', 'sku', 'base_unit'],
    '/recipes': ['name', 'code'],
    '/locations': ['name', 'code', 'type'],
    '/suppliers': ['name', 'code', 'phone'],
    '/sales': ['receipt_number', 'status', 'channel', 'total_amount'],
    '/purchase-orders': ['order_number', 'status', 'total_amount'],
    '/goods-receipts': ['receipt_number', 'received_at', 'status'],
    '/expenses': ['description', 'amount', 'expense_date'],
    '/waste-events': ['waste_date', 'reason', 'estimated_loss'],
  };

  const schema = schemaOf(schemaName);
  const props = schema?.properties ?? {};
  const names = preferred[path] ?? ['id', ...Object.keys(props).slice(0, 4)];

  return names
    .filter((name) => name === 'id' || props[name] || name.endsWith('_at') || name.endsWith('_date'))
    .slice(0, 5)
    .map((name) => {
      let format = 'text';
      if (name === 'id') format = 'mono';
      else if (moneyKeys.test(name)) format = 'currency';
      else if (dateKeys.test(name)) format = 'date';
      else if (name.startsWith('is_')) format = 'badge';
      else if (['status', 'channel', 'role', 'dimension', 'type', 'reason'].includes(name)) format = 'badge';
      return { key: name, label: humanize(name.replace(/_/g, '_')), format };
    });
}

const viewConfigs = {
  '/tenants/me': ['name', 'legal_name', 'business_type', 'status'],
  '/tenants/members': ['display_name', 'email', 'role', 'status'],
  '/inventory/movements': ['created_at', 'movement_type', 'quantity', 'product_id'],
  '/inventory/balances': ['product_name_snapshot', 'quantity_on_hand', 'reserved_quantity', 'available_quantity'],
  '/reports/daily': ['business_date', 'transaction_count', 'net_sales', 'estimated_waste_loss'],
  '/reports/product-margin': ['product_name_snapshot', 'net_sales', 'cost_of_goods_sold', 'gross_profit'],
  '/reports/top-products': ['product_name_snapshot', 'units_sold', 'net_sales', 'gross_profit'],
  '/reports/inventory-valuation': ['product_name_snapshot', 'quantity_on_hand', 'average_cost', 'total_value'],
  '/reports/low-stock': ['name', 'quantity_on_hand', 'reorder_point', 'target_stock'],
  '/forecasts/runs': ['created_at', 'status', 'horizon_days'],
  '/recommendations': ['title', 'recommendation_type', 'priority', 'status'],
  '/audit-log': ['created_at', 'action', 'entity', 'entity_id'],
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
      }))
    : buildColumns(path, schemaName);

  resources.push({
    key: keyFromPath(path),
    label: labels[path] ?? humanize(path.split('/').filter(Boolean).pop()),
    description: get.summary ?? `${labels[path] ?? humanize(path)} data`,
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
