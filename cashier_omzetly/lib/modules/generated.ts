// Generated from service_omzetly/docs/openapi.json — do not edit manually.
import type { ResourceConfig } from "./types";

export const resources: ResourceConfig[] = [
  {
    "key": "tenants-me",
    "label": "Profil Tenant",
    "description": "Informasi tenant aktif, tipe bisnis, dan status.",
    "path": "/tenants/me",
    "kind": "view",
    "columns": [
      {
        "key": "name",
        "label": "Nama",
        "format": "text"
      },
      {
        "key": "legal_name",
        "label": "Nama legal",
        "format": "text"
      },
      {
        "key": "business_type",
        "label": "Tipe bisnis",
        "format": "text"
      },
      {
        "key": "status",
        "label": "Status",
        "format": "badge"
      }
    ],
    "fields": [],
    "supports": {
      "create": false,
      "edit": false,
      "remove": false,
      "detail": false
    }
  },
  {
    "key": "tenants-members",
    "label": "Anggota Tenant",
    "description": "Anggota tim yang memiliki akses ke tenant ini.",
    "path": "/tenants/members",
    "kind": "view",
    "columns": [
      {
        "key": "display_name",
        "label": "Nama anggota",
        "format": "text"
      },
      {
        "key": "email",
        "label": "Email",
        "format": "text"
      },
      {
        "key": "role",
        "label": "Peran",
        "format": "badge"
      },
      {
        "key": "status",
        "label": "Status",
        "format": "badge"
      }
    ],
    "fields": [],
    "supports": {
      "create": false,
      "edit": false,
      "remove": false,
      "detail": false
    }
  },
  {
    "key": "memberships",
    "label": "Keanggotaan",
    "description": "Atur anggota tim, peran, dan status keanggotaan.",
    "path": "/memberships",
    "kind": "crud",
    "columns": [
      {
        "key": "display_name",
        "label": "Nama anggota",
        "format": "text"
      },
      {
        "key": "email",
        "label": "Email",
        "format": "text"
      },
      {
        "key": "role",
        "label": "Peran",
        "format": "badge"
      },
      {
        "key": "status",
        "label": "Status",
        "format": "badge"
      },
      {
        "key": "joined_at",
        "label": "Bergabung",
        "format": "date"
      }
    ],
    "fields": [
      {
        "name": "userId",
        "label": "Anggota",
        "type": "relation",
        "required": true
      },
      {
        "name": "role",
        "label": "Peran (key)",
        "type": "text",
        "required": true,
        "defaultValue": "cashier",
        "example": "owner/admin/manager/cashier/inventory_staff/viewer atau key role custom"
      },
      {
        "name": "status",
        "label": "Status",
        "type": "select",
        "options": [
          {
            "value": "active",
            "label": "Aktif"
          },
          {
            "value": "invited",
            "label": "Diundang"
          }
        ],
        "required": false,
        "defaultValue": "invited"
      }
    ],
    "supports": {
      "create": true,
      "edit": true,
      "remove": true,
      "detail": true
    }
  },
  {
    "key": "branches",
    "label": "Cabang",
    "description": "Cabang usaha, kode, kontak, dan status aktif.",
    "path": "/branches",
    "kind": "crud",
    "columns": [
      {
        "key": "name",
        "label": "Nama",
        "format": "text"
      },
      {
        "key": "code",
        "label": "Kode",
        "format": "text"
      },
      {
        "key": "phone",
        "label": "Telepon",
        "format": "text"
      },
      {
        "key": "is_active",
        "label": "Aktif",
        "format": "badge"
      }
    ],
    "fields": [
      {
        "name": "name",
        "label": "Nama",
        "type": "text",
        "required": true
      },
      {
        "name": "code",
        "label": "Kode",
        "type": "text",
        "required": true
      },
      {
        "name": "address",
        "label": "Alamat",
        "type": "textarea",
        "required": false
      },
      {
        "name": "phone",
        "label": "Telepon",
        "type": "text",
        "required": false
      },
      {
        "name": "timezone",
        "label": "Zona waktu",
        "type": "text",
        "required": false,
        "defaultValue": "Asia/Jakarta"
      },
      {
        "name": "isActive",
        "label": "Aktif",
        "type": "boolean",
        "required": false,
        "defaultValue": true
      }
    ],
    "supports": {
      "create": true,
      "edit": true,
      "remove": true,
      "detail": true
    }
  },
  {
    "key": "units",
    "label": "Satuan",
    "description": "Satuan ukur untuk bahan dan produk.",
    "path": "/units",
    "kind": "crud",
    "columns": [
      {
        "key": "name",
        "label": "Nama",
        "format": "text"
      },
      {
        "key": "symbol",
        "label": "Simbol",
        "format": "text"
      },
      {
        "key": "dimension",
        "label": "Dimensi",
        "format": "badge"
      },
      {
        "key": "is_base",
        "label": "Satuan dasar",
        "format": "badge"
      }
    ],
    "fields": [
      {
        "name": "name",
        "label": "Nama",
        "type": "text",
        "required": true
      },
      {
        "name": "symbol",
        "label": "Simbol",
        "type": "text",
        "required": true
      },
      {
        "name": "dimension",
        "label": "Dimensi",
        "type": "select",
        "options": [
          {
            "value": "mass",
            "label": "Massa"
          },
          {
            "value": "volume",
            "label": "Volume"
          },
          {
            "value": "count",
            "label": "Jumlah"
          },
          {
            "value": "length",
            "label": "Panjang"
          },
          {
            "value": "other",
            "label": "Lainnya"
          }
        ],
        "required": true
      },
      {
        "name": "isBase",
        "label": "Satuan dasar",
        "type": "boolean",
        "required": false,
        "defaultValue": false
      }
    ],
    "supports": {
      "create": true,
      "edit": true,
      "remove": true,
      "detail": true
    }
  },
  {
    "key": "unit-conversions",
    "label": "Konversi Satuan",
    "description": "Konversi antar satuan, misalnya gram ke kilogram.",
    "path": "/unit-conversions",
    "kind": "crud",
    "columns": [
      {
        "key": "from_unit_id",
        "label": "Satuan asal",
        "format": "text",
        "relationPath": "/units"
      },
      {
        "key": "to_unit_id",
        "label": "Satuan tujuan",
        "format": "text",
        "relationPath": "/units"
      },
      {
        "key": "factor",
        "label": "Faktor konversi",
        "format": "text"
      }
    ],
    "fields": [
      {
        "name": "fromUnitId",
        "label": "Satuan asal",
        "type": "relation",
        "required": true,
        "relationPath": "/units"
      },
      {
        "name": "toUnitId",
        "label": "Satuan tujuan",
        "type": "relation",
        "required": true,
        "relationPath": "/units"
      },
      {
        "name": "factor",
        "label": "Faktor konversi",
        "type": "number",
        "required": true
      }
    ],
    "supports": {
      "create": true,
      "edit": true,
      "remove": true,
      "detail": true
    }
  },
  {
    "key": "categories",
    "label": "Kategori",
    "description": "Kategori produk untuk mengelompokkan menu.",
    "path": "/categories",
    "kind": "crud",
    "columns": [
      {
        "key": "name",
        "label": "Nama",
        "format": "text"
      },
      {
        "key": "parent_id",
        "label": "Kategori induk",
        "format": "text",
        "relationPath": "/categories"
      }
    ],
    "fields": [
      {
        "name": "name",
        "label": "Nama",
        "type": "text",
        "required": true
      },
      {
        "name": "parentId",
        "label": "Kategori induk",
        "type": "relation",
        "required": false
      }
    ],
    "supports": {
      "create": true,
      "edit": true,
      "remove": true,
      "detail": true
    }
  },
  {
    "key": "products",
    "label": "Produk",
    "description": "Produk jualan, harga, dan pengaturan stok.",
    "path": "/products",
    "kind": "crud",
    "columns": [
      {
        "key": "image_url",
        "label": "Gambar",
        "format": "image"
      },
      {
        "key": "name",
        "label": "Nama",
        "format": "text"
      },
      {
        "key": "sku",
        "label": "SKU",
        "format": "text"
      },
      {
        "key": "barcode",
        "label": "Barcode",
        "format": "barcode"
      },
      {
        "key": "stock_quantity",
        "label": "Stok",
        "format": "number"
      },
      {
        "key": "cost_price",
        "label": "Harga modal",
        "format": "currency"
      },
      {
        "key": "sale_price",
        "label": "Harga jual",
        "format": "currency"
      },
      {
        "key": "ingredients_summary",
        "label": "Bahan",
        "format": "text"
      },
      {
        "key": "is_active",
        "label": "Aktif",
        "format": "badge"
      }
    ],
    "fields": [
      {
        "name": "sku",
        "label": "SKU",
        "type": "text",
        "required": true
      },
      {
        "name": "barcode",
        "label": "Barcode",
        "type": "text",
        "required": false
      },
      {
        "name": "name",
        "label": "Nama",
        "type": "text",
        "required": true
      },
      {
        "name": "imageUrl",
        "label": "Gambar produk",
        "type": "image",
        "required": false
      },
      {
        "name": "categoryId",
        "label": "Kategori",
        "type": "relation",
        "required": true,
        "relationPath": "/categories"
      },
      {
        "name": "costPrice",
        "label": "Harga modal",
        "type": "number",
        "required": true
      },
      {
        "name": "salePrice",
        "label": "Harga jual",
        "type": "number",
        "required": true
      },
      {
        "name": "stockQuantity",
        "label": "Stok produk",
        "type": "number",
        "required": false
      },
      {
        "name": "description",
        "label": "Deskripsi",
        "type": "textarea",
        "required": false
      },
      {
        "name": "isActive",
        "label": "Aktif",
        "type": "boolean",
        "required": false,
        "defaultValue": true
      },
      {
        "name": "trackInventory",
        "label": "Lacak stok",
        "type": "boolean",
        "required": false,
        "defaultValue": true
      },
      {
        "name": "ingredients",
        "label": "Bahan produk (satuan dasar)",
        "type": "json",
        "required": false,
        "jsonType": "array",
        "sendEmpty": true,
        "itemFields": [
          {
            "name": "ingredientId",
            "label": "Bahan",
            "type": "relation",
            "required": true,
            "relationPath": "/ingredients"
          },
          {
            "name": "quantity",
            "label": "Jumlah (satuan dasar)",
            "type": "number",
            "required": true
          },
          {
            "name": "validFrom",
            "label": "Berlaku dari",
            "type": "date",
            "required": false
          },
          {
            "name": "validUntil",
            "label": "Berlaku sampai",
            "type": "date",
            "required": false
          }
        ]
      }
    ],
    "supports": {
      "create": true,
      "edit": true,
      "remove": true,
      "detail": true
    }
  },
  {
    "key": "ingredients",
    "label": "Bahan Baku",
    "description": "Bahan baku, satuan dasar, dan batas stok.",
    "path": "/ingredients",
    "kind": "crud",
    "columns": [
      {
        "key": "name",
        "label": "Nama",
        "format": "text"
      },
      {
        "key": "sku",
        "label": "SKU",
        "format": "text"
      },
      {
        "key": "reorder_point",
        "label": "Titik order ulang",
        "format": "text"
      },
      {
        "key": "target_stock",
        "label": "Stok target",
        "format": "text"
      }
    ],
    "fields": [
      {
        "name": "name",
        "label": "Nama",
        "type": "text",
        "required": true
      },
      {
        "name": "sku",
        "label": "SKU",
        "type": "text",
        "required": false
      },
      {
        "name": "baseUnitId",
        "label": "Satuan dasar",
        "type": "relation",
        "required": true,
        "relationPath": "/units"
      },
      {
        "name": "reorderPoint",
        "label": "Titik order ulang",
        "type": "number",
        "required": false
      },
      {
        "name": "targetStock",
        "label": "Stok target",
        "type": "number",
        "required": false
      },
      {
        "name": "averageUnitCost",
        "label": "Biaya rata-rata",
        "type": "number",
        "required": false
      },
      {
        "name": "shelfLifeDays",
        "label": "Masa simpan (hari)",
        "type": "number",
        "required": false
      }
    ],
    "supports": {
      "create": true,
      "edit": true,
      "remove": true,
      "detail": true
    }
  },
  {
    "key": "recipes",
    "label": "Resep",
    "description": "Komposisi bahan untuk setiap produk.",
    "path": "/recipes",
    "kind": "crud",
    "columns": [
      {
        "key": "product_id",
        "label": "Produk",
        "format": "text",
        "relationPath": "/products"
      },
      {
        "key": "ingredient_id",
        "label": "Bahan",
        "format": "text",
        "relationPath": "/ingredients"
      },
      {
        "key": "quantity",
        "label": "Jumlah",
        "format": "text"
      },
      {
        "key": "expected_yield",
        "label": "Hasil yang diharapkan",
        "format": "text"
      },
      {
        "key": "valid_from",
        "label": "Berlaku dari",
        "format": "text"
      }
    ],
    "fields": [
      {
        "name": "productId",
        "label": "Produk",
        "type": "relation",
        "required": true,
        "relationPath": "/products"
      },
      {
        "name": "ingredientId",
        "label": "Bahan",
        "type": "relation",
        "required": true,
        "relationPath": "/ingredients"
      },
      {
        "name": "quantity",
        "label": "Jumlah",
        "type": "number",
        "required": true
      },
      {
        "name": "expectedYield",
        "label": "Hasil yang diharapkan",
        "type": "number",
        "required": false
      },
      {
        "name": "validFrom",
        "label": "Berlaku dari",
        "type": "date",
        "required": false
      },
      {
        "name": "validUntil",
        "label": "Berlaku sampai",
        "type": "date",
        "required": false
      }
    ],
    "supports": {
      "create": true,
      "edit": true,
      "remove": true,
      "detail": true
    }
  },
  {
    "key": "locations",
    "label": "Lokasi",
    "description": "Lokasi penyimpanan stok di setiap cabang.",
    "path": "/locations",
    "kind": "crud",
    "columns": [
      {
        "key": "name",
        "label": "Nama",
        "format": "text"
      },
      {
        "key": "branch_id",
        "label": "Cabang",
        "format": "text",
        "relationPath": "/branches"
      },
      {
        "key": "is_active",
        "label": "Aktif",
        "format": "badge"
      }
    ],
    "fields": [
      {
        "name": "branchId",
        "label": "Cabang",
        "type": "relation",
        "required": true,
        "relationPath": "/branches"
      },
      {
        "name": "name",
        "label": "Nama",
        "type": "text",
        "required": true
      },
      {
        "name": "isActive",
        "label": "Aktif",
        "type": "boolean",
        "required": false,
        "defaultValue": true
      }
    ],
    "supports": {
      "create": true,
      "edit": true,
      "remove": true,
      "detail": true
    }
  },
  {
    "key": "suppliers",
    "label": "Pemasok",
    "description": "Pemasok bahan baku dan kontak mereka.",
    "path": "/suppliers",
    "kind": "crud",
    "columns": [
      {
        "key": "name",
        "label": "Nama",
        "format": "text"
      },
      {
        "key": "phone",
        "label": "Telepon",
        "format": "text"
      },
      {
        "key": "email",
        "label": "Email",
        "format": "text"
      },
      {
        "key": "is_active",
        "label": "Aktif",
        "format": "badge"
      }
    ],
    "fields": [
      {
        "name": "name",
        "label": "Nama",
        "type": "text",
        "required": true
      },
      {
        "name": "contactName",
        "label": "Contact Name",
        "type": "text",
        "required": false
      },
      {
        "name": "phone",
        "label": "Telepon",
        "type": "text",
        "required": false
      },
      {
        "name": "email",
        "label": "Email",
        "type": "text",
        "required": false
      },
      {
        "name": "address",
        "label": "Alamat",
        "type": "textarea",
        "required": false
      },
      {
        "name": "notes",
        "label": "Catatan",
        "type": "textarea",
        "required": false
      },
      {
        "name": "isActive",
        "label": "Aktif",
        "type": "boolean",
        "required": false,
        "defaultValue": true
      }
    ],
    "supports": {
      "create": true,
      "edit": true,
      "remove": true,
      "detail": true
    }
  },
  {
    "key": "expense-categories",
    "label": "Kategori Biaya",
    "description": "Kategori untuk mengelompokkan biaya operasional.",
    "path": "/expense-categories",
    "kind": "crud",
    "columns": [
      {
        "key": "name",
        "label": "Nama",
        "format": "text"
      }
    ],
    "fields": [
      {
        "name": "name",
        "label": "Nama",
        "type": "text",
        "required": true
      }
    ],
    "supports": {
      "create": true,
      "edit": true,
      "remove": true,
      "detail": true
    }
  },
  {
    "key": "expenses",
    "label": "Biaya",
    "description": "Catat biaya operasional dan status pembayarannya.",
    "path": "/expenses",
    "kind": "crud",
    "columns": [
      {
        "key": "expense_number",
        "label": "Nomor biaya",
        "format": "currency"
      },
      {
        "key": "description",
        "label": "Deskripsi",
        "format": "text"
      },
      {
        "key": "amount",
        "label": "Jumlah",
        "format": "currency"
      },
      {
        "key": "spent_at",
        "label": "Waktu biaya",
        "format": "date"
      },
      {
        "key": "status",
        "label": "Status",
        "format": "badge"
      }
    ],
    "fields": [
      {
        "name": "branchId",
        "label": "Cabang",
        "type": "relation",
        "required": true,
        "relationPath": "/branches"
      },
      {
        "name": "categoryId",
        "label": "Kategori biaya",
        "type": "relation",
        "required": false,
        "relationPath": "/expense-categories"
      },
      {
        "name": "expenseNumber",
        "label": "Nomor biaya",
        "type": "text",
        "required": true
      },
      {
        "name": "description",
        "label": "Deskripsi",
        "type": "textarea",
        "required": true
      },
      {
        "name": "amount",
        "label": "Jumlah",
        "type": "number",
        "required": true
      },
      {
        "name": "spentAt",
        "label": "Waktu biaya",
        "type": "datetime",
        "required": false
      },
      {
        "name": "paymentMethod",
        "label": "Payment Method",
        "type": "select",
        "options": [
          {
            "value": "cash",
            "label": "Tunai"
          },
          {
            "value": "bank_transfer",
            "label": "Transfer bank"
          },
          {
            "value": "card",
            "label": "Kartu"
          },
          {
            "value": "e_wallet",
            "label": "E-wallet"
          },
          {
            "value": "other",
            "label": "Lainnya"
          }
        ],
        "required": false
      },
      {
        "name": "status",
        "label": "Status",
        "type": "select",
        "options": [
          {
            "value": "draft",
            "label": "Draft"
          },
          {
            "value": "posted",
            "label": "Diposting"
          }
        ],
        "required": false,
        "defaultValue": "posted"
      },
      {
        "name": "vendorName",
        "label": "Vendor Name",
        "type": "text",
        "required": false
      },
      {
        "name": "notes",
        "label": "Catatan",
        "type": "textarea",
        "required": false
      }
    ],
    "supports": {
      "create": true,
      "edit": true,
      "remove": true,
      "detail": true
    }
  },
  {
    "key": "purchase-orders",
    "label": "Pesanan Pembelian",
    "description": "Buat dan pantau pesanan pembelian bahan.",
    "path": "/purchase-orders",
    "kind": "crud",
    "columns": [
      {
        "key": "order_number",
        "label": "Nomor PO",
        "format": "text"
      },
      {
        "key": "status",
        "label": "Status",
        "format": "badge"
      },
      {
        "key": "ordered_at",
        "label": "Waktu pesan",
        "format": "date"
      },
      {
        "key": "expected_at",
        "label": "Perkiraan tiba",
        "format": "date"
      }
    ],
    "fields": [
      {
        "name": "branchId",
        "label": "Cabang",
        "type": "relation",
        "required": true,
        "relationPath": "/branches"
      },
      {
        "name": "supplierId",
        "label": "Supplier",
        "type": "relation",
        "required": false,
        "relationPath": "/suppliers"
      },
      {
        "name": "orderNumber",
        "label": "Nomor PO",
        "type": "text",
        "required": true
      },
      {
        "name": "status",
        "label": "Status",
        "type": "select",
        "options": [
          {
            "value": "draft",
            "label": "Draft"
          },
          {
            "value": "ordered",
            "label": "Dipesan"
          }
        ],
        "required": false,
        "defaultValue": "draft"
      },
      {
        "name": "orderedAt",
        "label": "Waktu pesan",
        "type": "datetime",
        "required": false
      },
      {
        "name": "expectedAt",
        "label": "Perkiraan tiba",
        "type": "datetime",
        "required": false
      },
      {
        "name": "notes",
        "label": "Catatan",
        "type": "textarea",
        "required": false
      },
      {
        "name": "lines",
        "label": "Item pembelian",
        "type": "json",
        "required": false,
        "jsonType": "array",
        "itemFields": [
          {
            "name": "ingredientId",
            "label": "Bahan",
            "type": "relation",
            "required": true,
            "relationPath": "/ingredients"
          },
          {
            "name": "orderedQuantity",
            "label": "Jumlah dipesan",
            "type": "number",
            "required": true
          },
          {
            "name": "unitId",
            "label": "Satuan",
            "type": "relation",
            "required": true,
            "relationPath": "/units"
          },
          {
            "name": "unitCost",
            "label": "Biaya satuan",
            "type": "number",
            "required": true
          }
        ]
      }
    ],
    "supports": {
      "create": true,
      "edit": false,
      "remove": false,
      "detail": true
    }
  },
  {
    "key": "goods-receipts",
    "label": "Penerimaan Barang",
    "description": "Catat barang datang dan tambah stok.",
    "path": "/goods-receipts",
    "kind": "crud",
    "columns": [
      {
        "key": "receipt_number",
        "label": "Nomor transaksi",
        "format": "text"
      },
      {
        "key": "received_at",
        "label": "Waktu terima",
        "format": "date"
      },
      {
        "key": "status",
        "label": "Status",
        "format": "badge"
      },
      {
        "key": "location_id",
        "label": "Lokasi",
        "format": "text",
        "relationPath": "/locations"
      }
    ],
    "fields": [
      {
        "name": "purchaseOrderId",
        "label": "Purchase order",
        "type": "relation",
        "required": false,
        "relationPath": "/purchase-orders"
      },
      {
        "name": "branchId",
        "label": "Cabang",
        "type": "relation",
        "required": true,
        "relationPath": "/branches"
      },
      {
        "name": "locationId",
        "label": "Lokasi",
        "type": "relation",
        "required": true,
        "relationPath": "/locations"
      },
      {
        "name": "receiptNumber",
        "label": "Nomor transaksi",
        "type": "text",
        "required": true
      },
      {
        "name": "status",
        "label": "Status",
        "type": "select",
        "options": [
          {
            "value": "draft",
            "label": "Draft"
          },
          {
            "value": "posted",
            "label": "Diposting"
          }
        ],
        "required": false,
        "defaultValue": "posted"
      },
      {
        "name": "receivedAt",
        "label": "Waktu terima",
        "type": "datetime",
        "required": false
      },
      {
        "name": "notes",
        "label": "Catatan",
        "type": "textarea",
        "required": false
      },
      {
        "name": "lines",
        "label": "Item penerimaan",
        "type": "json",
        "required": true,
        "jsonType": "array",
        "itemFields": [
          {
            "name": "purchaseOrderLineId",
            "label": "Baris purchase order",
            "type": "relation",
            "required": false
          },
          {
            "name": "ingredientId",
            "label": "Bahan",
            "type": "relation",
            "required": true,
            "relationPath": "/ingredients"
          },
          {
            "name": "ingredientLotId",
            "label": "Lot bahan",
            "type": "relation",
            "required": false
          },
          {
            "name": "receivedQuantity",
            "label": "Jumlah diterima",
            "type": "number",
            "required": true
          },
          {
            "name": "unitId",
            "label": "Satuan",
            "type": "relation",
            "required": true,
            "relationPath": "/units"
          },
          {
            "name": "unitCost",
            "label": "Biaya satuan",
            "type": "number",
            "required": true
          }
        ],
        "minItems": 1
      }
    ],
    "supports": {
      "create": true,
      "edit": false,
      "remove": false,
      "detail": true
    }
  },
  {
    "key": "sales",
    "label": "Penjualan",
    "description": "Catat transaksi penjualan beserta item dan pembayaran.",
    "path": "/sales",
    "kind": "crud",
    "columns": [
      {
        "key": "receipt_number",
        "label": "Nomor transaksi",
        "format": "text"
      },
      {
        "key": "items_summary",
        "label": "Produk",
        "format": "text"
      },
      {
        "key": "status",
        "label": "Status",
        "format": "badge"
      },
      {
        "key": "payment_methods",
        "label": "Pembayaran",
        "format": "text"
      },
      {
        "key": "sold_at",
        "label": "Waktu jual",
        "format": "date"
      },
      {
        "key": "total_amount",
        "label": "Total",
        "format": "currency"
      }
    ],
    "fields": [
      {
        "name": "branchId",
        "label": "Cabang",
        "type": "relation",
        "required": true,
        "relationPath": "/branches"
      },
      {
        "name": "receiptNumber",
        "label": "Nomor transaksi",
        "type": "text",
        "required": true
      },
      {
        "name": "status",
        "label": "Status",
        "type": "select",
        "options": [
          {
            "value": "draft",
            "label": "Draft"
          },
          {
            "value": "completed",
            "label": "Selesai"
          }
        ],
        "required": false,
        "defaultValue": "completed"
      },
      {
        "name": "channel",
        "label": "Saluran",
        "type": "select",
        "options": [
          {
            "value": "in_store",
            "label": "Di toko"
          },
          {
            "value": "online",
            "label": "Online"
          },
          {
            "value": "manual",
            "label": "Manual"
          },
          {
            "value": "other",
            "label": "Lainnya"
          }
        ],
        "required": false,
        "defaultValue": "in_store"
      },
      {
        "name": "soldAt",
        "label": "Waktu jual",
        "type": "datetime",
        "required": false
      },
      {
        "name": "discountAmount",
        "label": "Diskon",
        "type": "number",
        "required": false
      },
      {
        "name": "taxAmount",
        "label": "Pajak",
        "type": "number",
        "required": false
      },
      {
        "name": "notes",
        "label": "Catatan",
        "type": "textarea",
        "required": false
      },
      {
        "name": "lines",
        "label": "Item penjualan",
        "type": "json",
        "required": true,
        "jsonType": "array",
        "itemFields": [
          {
            "name": "productId",
            "label": "Produk",
            "type": "relation",
            "required": true,
            "relationPath": "/products"
          },
          {
            "name": "locationId",
            "label": "Lokasi",
            "type": "relation",
            "required": false,
            "relationPath": "/locations"
          },
          {
            "name": "quantity",
            "label": "Jumlah",
            "type": "number",
            "required": true
          },
          {
            "name": "unitPrice",
            "label": "Harga satuan",
            "type": "number",
            "required": true
          },
          {
            "name": "discountAmount",
            "label": "Diskon",
            "type": "number",
            "required": false
          },
          {
            "name": "taxAmount",
            "label": "Pajak",
            "type": "number",
            "required": false
          },
          {
            "name": "costAmount",
            "label": "Nilai modal",
            "type": "number",
            "required": false
          },
          {
            "name": "calculationMethod",
            "label": "Calculation Method",
            "type": "select",
            "options": [
              {
                "value": "remaining",
                "label": "Sisa stok"
              },
              {
                "value": "sold",
                "label": "Terjual"
              }
            ],
            "required": false
          }
        ],
        "minItems": 1
      },
      {
        "name": "payments",
        "label": "Pembayaran",
        "type": "json",
        "required": false,
        "jsonType": "array",
        "itemFields": [
          {
            "name": "method",
            "label": "Metode",
            "type": "select",
            "options": [
              {
                "value": "cash",
                "label": "Tunai"
              },
              {
                "value": "bank_transfer",
                "label": "Transfer bank"
              },
              {
                "value": "card",
                "label": "Kartu"
              },
              {
                "value": "e_wallet",
                "label": "E-wallet"
              },
              {
                "value": "other",
                "label": "Lainnya"
              }
            ],
            "required": true
          },
          {
            "name": "amount",
            "label": "Jumlah",
            "type": "number",
            "required": true
          },
          {
            "name": "status",
            "label": "Status",
            "type": "select",
            "options": [
              {
                "value": "pending",
                "label": "Tertunda"
              },
              {
                "value": "settled",
                "label": "Lunas"
              },
              {
                "value": "failed",
                "label": "Gagal"
              },
              {
                "value": "refunded",
                "label": "Refund"
              }
            ],
            "required": false,
            "defaultValue": "settled"
          },
          {
            "name": "reference",
            "label": "Referensi",
            "type": "text",
            "required": false
          },
          {
            "name": "paidAt",
            "label": "Waktu bayar",
            "type": "datetime",
            "required": false
          }
        ]
      }
    ],
    "supports": {
      "create": true,
      "edit": false,
      "remove": false,
      "detail": true
    }
  },
  {
    "key": "waste-events",
    "label": "Limbah",
    "description": "Catat bahan terbuang, rusak, atau kedaluwarsa.",
    "path": "/waste-events",
    "kind": "crud",
    "columns": [
      {
        "key": "event_number",
        "label": "Nomor limbah",
        "format": "text"
      },
      {
        "key": "reason",
        "label": "Alasan",
        "format": "badge"
      },
      {
        "key": "occurred_at",
        "label": "Waktu kejadian",
        "format": "date"
      },
      {
        "key": "status",
        "label": "Status",
        "format": "badge"
      }
    ],
    "fields": [
      {
        "name": "branchId",
        "label": "Cabang",
        "type": "relation",
        "required": true,
        "relationPath": "/branches"
      },
      {
        "name": "locationId",
        "label": "Lokasi",
        "type": "relation",
        "required": false,
        "relationPath": "/locations"
      },
      {
        "name": "eventNumber",
        "label": "Nomor limbah",
        "type": "text",
        "required": true
      },
      {
        "name": "occurredAt",
        "label": "Waktu kejadian",
        "type": "datetime",
        "required": false
      },
      {
        "name": "reason",
        "label": "Alasan",
        "type": "select",
        "options": [
          {
            "value": "expired",
            "label": "Kedaluwarsa"
          },
          {
            "value": "overproduction",
            "label": "Kelebihan produksi"
          },
          {
            "value": "spoilage",
            "label": "Rusak"
          },
          {
            "value": "damage",
            "label": "Rusak"
          },
          {
            "value": "quality_issue",
            "label": "Masalah kualitas"
          },
          {
            "value": "other",
            "label": "Lainnya"
          }
        ],
        "required": true
      },
      {
        "name": "notes",
        "label": "Catatan",
        "type": "textarea",
        "required": false
      },
      {
        "name": "status",
        "label": "Status",
        "type": "select",
        "options": [
          {
            "value": "draft",
            "label": "Draft"
          },
          {
            "value": "posted",
            "label": "Diposting"
          }
        ],
        "required": false,
        "defaultValue": "posted"
      },
      {
        "name": "lines",
        "label": "Item limbah",
        "type": "json",
        "required": true,
        "jsonType": "array",
        "itemFields": [
          {
            "name": "ingredientId",
            "label": "Bahan",
            "type": "relation",
            "required": true,
            "relationPath": "/ingredients"
          },
          {
            "name": "quantity",
            "label": "Jumlah",
            "type": "number",
            "required": true
          },
          {
            "name": "unitId",
            "label": "Satuan",
            "type": "relation",
            "required": true,
            "relationPath": "/units"
          },
          {
            "name": "estimatedUnitCost",
            "label": "Estimasi biaya satuan",
            "type": "number",
            "required": true
          }
        ],
        "minItems": 1
      }
    ],
    "supports": {
      "create": true,
      "edit": false,
      "remove": false,
      "detail": true
    }
  },
  {
    "key": "inventory-movements",
    "label": "Mutasi Stok",
    "description": "Riwayat perubahan stok dari transaksi dan penyesuaian.",
    "path": "/inventory/movements",
    "kind": "view",
    "columns": [
      {
        "key": "occurred_at",
        "label": "Waktu kejadian",
        "format": "date"
      },
      {
        "key": "movement_type",
        "label": "Jenis mutasi",
        "format": "text"
      },
      {
        "key": "quantity_delta",
        "label": "Perubahan stok",
        "format": "text"
      },
      {
        "key": "ingredient_id",
        "label": "Bahan",
        "format": "text",
        "relationPath": "/ingredients"
      }
    ],
    "fields": [],
    "supports": {
      "create": false,
      "edit": false,
      "remove": false,
      "detail": false
    }
  },
  {
    "key": "inventory-balances",
    "label": "Saldo Stok",
    "description": "Posisi stok terkini per bahan dan lokasi.",
    "path": "/inventory/balances",
    "kind": "view",
    "columns": [
      {
        "key": "ingredient_id",
        "label": "Bahan",
        "format": "text",
        "relationPath": "/ingredients"
      },
      {
        "key": "quantity_on_hand",
        "label": "Stok tersedia",
        "format": "text"
      },
      {
        "key": "location_id",
        "label": "Lokasi",
        "format": "text",
        "relationPath": "/locations"
      },
      {
        "key": "updated_at",
        "label": "Diperbarui",
        "format": "date"
      }
    ],
    "fields": [],
    "supports": {
      "create": false,
      "edit": false,
      "remove": false,
      "detail": false
    }
  },
  {
    "key": "reports-daily",
    "label": "Laporan Harian",
    "description": "Ringkasan penjualan, biaya, dan limbah per hari.",
    "path": "/reports/daily",
    "kind": "view",
    "columns": [
      {
        "key": "business_date",
        "label": "Tanggal",
        "format": "date"
      },
      {
        "key": "transaction_count",
        "label": "Jumlah transaksi",
        "format": "text"
      },
      {
        "key": "net_sales",
        "label": "Penjualan bersih",
        "format": "currency"
      },
      {
        "key": "estimated_waste_loss",
        "label": "Estimasi kerugian waste",
        "format": "text"
      }
    ],
    "fields": [],
    "supports": {
      "create": false,
      "edit": false,
      "remove": false,
      "detail": false
    }
  },
  {
    "key": "reports-product-margin",
    "label": "Margin Produk",
    "description": "Margin dan profitabilitas setiap produk.",
    "path": "/reports/product-margin",
    "kind": "view",
    "columns": [
      {
        "key": "product_name_snapshot",
        "label": "Nama produk",
        "format": "text"
      },
      {
        "key": "net_sales",
        "label": "Penjualan bersih",
        "format": "currency"
      },
      {
        "key": "cost_of_goods_sold",
        "label": "Harga pokok penjualan",
        "format": "currency"
      },
      {
        "key": "gross_profit",
        "label": "Laba kotor",
        "format": "currency"
      }
    ],
    "fields": [],
    "supports": {
      "create": false,
      "edit": false,
      "remove": false,
      "detail": false
    }
  },
  {
    "key": "reports-top-products",
    "label": "Produk Terlaris",
    "description": "Produk dengan penjualan terbaik.",
    "path": "/reports/top-products",
    "kind": "view",
    "columns": [
      {
        "key": "product_name_snapshot",
        "label": "Nama produk",
        "format": "text"
      },
      {
        "key": "units_sold",
        "label": "Unit terjual",
        "format": "text"
      },
      {
        "key": "net_sales",
        "label": "Penjualan bersih",
        "format": "currency"
      },
      {
        "key": "gross_profit",
        "label": "Laba kotor",
        "format": "currency"
      }
    ],
    "fields": [],
    "supports": {
      "create": false,
      "edit": false,
      "remove": false,
      "detail": false
    }
  },
  {
    "key": "reports-inventory-valuation",
    "label": "Valuasi Stok",
    "description": "Nilai persediaan berdasarkan biaya rata-rata.",
    "path": "/reports/inventory-valuation",
    "kind": "view",
    "columns": [
      {
        "key": "ingredient_name",
        "label": "Nama bahan",
        "format": "text"
      },
      {
        "key": "quantity_on_hand",
        "label": "Stok tersedia",
        "format": "text"
      },
      {
        "key": "average_unit_cost",
        "label": "Biaya rata-rata",
        "format": "currency"
      },
      {
        "key": "estimated_value",
        "label": "Estimasi nilai",
        "format": "text"
      }
    ],
    "fields": [],
    "supports": {
      "create": false,
      "edit": false,
      "remove": false,
      "detail": false
    }
  },
  {
    "key": "reports-low-stock",
    "label": "Stok Menipis",
    "description": "Bahan yang sudah menyentuh batas stok minimum.",
    "path": "/reports/low-stock",
    "kind": "view",
    "columns": [
      {
        "key": "name",
        "label": "Nama",
        "format": "text"
      },
      {
        "key": "quantity_on_hand",
        "label": "Stok tersedia",
        "format": "text"
      },
      {
        "key": "reorder_point",
        "label": "Titik order ulang",
        "format": "text"
      },
      {
        "key": "target_stock",
        "label": "Stok target",
        "format": "text"
      }
    ],
    "fields": [],
    "supports": {
      "create": false,
      "edit": false,
      "remove": false,
      "detail": false
    }
  },
  {
    "key": "forecasts-runs",
    "label": "Riwayat Peramalan",
    "description": "Riwayat perhitungan peramalan permintaan.",
    "path": "/forecasts/runs",
    "kind": "view",
    "columns": [
      {
        "key": "generated_at",
        "label": "Waktu dibuat",
        "format": "date"
      },
      {
        "key": "status",
        "label": "Status",
        "format": "badge"
      },
      {
        "key": "method",
        "label": "Metode",
        "format": "text"
      },
      {
        "key": "model_name",
        "label": "Nama model",
        "format": "text"
      }
    ],
    "fields": [],
    "supports": {
      "create": false,
      "edit": false,
      "remove": false,
      "detail": true
    }
  },
  {
    "key": "recommendations",
    "label": "Rekomendasi",
    "description": "Saran restock dan tindakan berdasarkan peramalan.",
    "path": "/recommendations",
    "kind": "view",
    "columns": [
      {
        "key": "recommendation_type",
        "label": "Jenis rekomendasi",
        "format": "text"
      },
      {
        "key": "status",
        "label": "Status",
        "format": "badge"
      },
      {
        "key": "confidence",
        "label": "Kepercayaan",
        "format": "text"
      },
      {
        "key": "explanation",
        "label": "Penjelasan",
        "format": "text"
      }
    ],
    "fields": [],
    "supports": {
      "create": false,
      "edit": true,
      "remove": false,
      "detail": true
    }
  },
  {
    "key": "traceability-certifications",
    "label": "Sertifikasi",
    "description": "Sertifikasi dan dokumen pemasok.",
    "path": "/traceability/certifications",
    "kind": "crud",
    "columns": [
      {
        "key": "supplier_id",
        "label": "Supplier",
        "format": "text",
        "relationPath": "/suppliers"
      },
      {
        "key": "certification_name",
        "label": "Nama sertifikasi",
        "format": "text"
      },
      {
        "key": "certificate_number",
        "label": "Nomor sertifikat",
        "format": "text"
      },
      {
        "key": "verification_status",
        "label": "Status verifikasi",
        "format": "badge"
      },
      {
        "key": "expires_at",
        "label": "Kedaluwarsa",
        "format": "date"
      }
    ],
    "fields": [
      {
        "name": "supplierId",
        "label": "Supplier",
        "type": "relation",
        "required": true,
        "relationPath": "/suppliers"
      },
      {
        "name": "certificationName",
        "label": "Nama sertifikasi",
        "type": "text",
        "required": true
      },
      {
        "name": "certificateNumber",
        "label": "Nomor sertifikat",
        "type": "text",
        "required": false
      },
      {
        "name": "issuer",
        "label": "Penerbit",
        "type": "text",
        "required": false
      },
      {
        "name": "issuedAt",
        "label": "Tanggal terbit",
        "type": "date",
        "required": false
      },
      {
        "name": "expiresAt",
        "label": "Kedaluwarsa",
        "type": "date",
        "required": false
      },
      {
        "name": "documentUri",
        "label": "URL dokumen",
        "type": "text",
        "required": false
      },
      {
        "name": "verificationStatus",
        "label": "Status verifikasi",
        "type": "select",
        "options": [
          {
            "value": "unverified",
            "label": "Belum diverifikasi"
          },
          {
            "value": "pending",
            "label": "Tertunda"
          },
          {
            "value": "verified",
            "label": "Terverifikasi"
          },
          {
            "value": "rejected",
            "label": "Ditolak"
          },
          {
            "value": "expired",
            "label": "Kedaluwarsa"
          }
        ],
        "required": false,
        "defaultValue": "unverified"
      },
      {
        "name": "verificationNotes",
        "label": "Catatan verifikasi",
        "type": "textarea",
        "required": false
      }
    ],
    "supports": {
      "create": true,
      "edit": true,
      "remove": true,
      "detail": true
    }
  },
  {
    "key": "traceability-batches",
    "label": "Batch Produksi",
    "description": "Batch produksi dan masa simpannya.",
    "path": "/traceability/batches",
    "kind": "crud",
    "columns": [
      {
        "key": "batch_code",
        "label": "Kode batch",
        "format": "text"
      },
      {
        "key": "product_id",
        "label": "Produk",
        "format": "text",
        "relationPath": "/products"
      },
      {
        "key": "produced_at",
        "label": "Waktu produksi",
        "format": "date"
      },
      {
        "key": "quantity",
        "label": "Jumlah",
        "format": "text"
      },
      {
        "key": "status",
        "label": "Status",
        "format": "badge"
      }
    ],
    "fields": [
      {
        "name": "branchId",
        "label": "Cabang",
        "type": "relation",
        "required": true,
        "relationPath": "/branches"
      },
      {
        "name": "productId",
        "label": "Produk",
        "type": "relation",
        "required": true,
        "relationPath": "/products"
      },
      {
        "name": "batchCode",
        "label": "Kode batch",
        "type": "text",
        "required": true
      },
      {
        "name": "producedAt",
        "label": "Waktu produksi",
        "type": "datetime",
        "required": true
      },
      {
        "name": "expiresAt",
        "label": "Kedaluwarsa",
        "type": "date",
        "required": false
      },
      {
        "name": "quantity",
        "label": "Jumlah",
        "type": "number",
        "required": true
      },
      {
        "name": "status",
        "label": "Status",
        "type": "select",
        "options": [
          {
            "value": "draft",
            "label": "Draft"
          },
          {
            "value": "released",
            "label": "Dilepas"
          },
          {
            "value": "recalled",
            "label": "Ditarik"
          },
          {
            "value": "expired",
            "label": "Kedaluwarsa"
          }
        ],
        "required": false,
        "defaultValue": "draft"
      }
    ],
    "supports": {
      "create": true,
      "edit": true,
      "remove": true,
      "detail": true
    }
  },
  {
    "key": "traceability-batch-ingredients",
    "label": "Komposisi Batch",
    "description": "Bahan dan lot yang dipakai dalam batch.",
    "path": "/traceability/batch-ingredients",
    "kind": "crud",
    "columns": [
      {
        "key": "batch_id",
        "label": "Batch",
        "format": "text",
        "relationPath": "/traceability/batches"
      },
      {
        "key": "ingredient_id",
        "label": "Bahan",
        "format": "text",
        "relationPath": "/ingredients"
      },
      {
        "key": "ingredient_lot_id",
        "label": "Lot bahan",
        "format": "text"
      },
      {
        "key": "quantity_used",
        "label": "Jumlah dipakai",
        "format": "text"
      }
    ],
    "fields": [
      {
        "name": "batchId",
        "label": "Batch",
        "type": "relation",
        "required": true,
        "relationPath": "/traceability/batches"
      },
      {
        "name": "ingredientId",
        "label": "Bahan",
        "type": "relation",
        "required": true,
        "relationPath": "/ingredients"
      },
      {
        "name": "ingredientLotId",
        "label": "Lot bahan",
        "type": "relation",
        "required": false
      },
      {
        "name": "quantityUsed",
        "label": "Jumlah dipakai",
        "type": "number",
        "required": true
      }
    ],
    "supports": {
      "create": true,
      "edit": true,
      "remove": true,
      "detail": true
    }
  },
  {
    "key": "traceability-qr-tokens",
    "label": "Token QR",
    "description": "Token QR untuk melacak batch produk.",
    "path": "/traceability/qr-tokens",
    "kind": "crud",
    "columns": [
      {
        "key": "batch_id",
        "label": "Batch",
        "format": "text",
        "relationPath": "/traceability/batches"
      },
      {
        "key": "is_active",
        "label": "Aktif",
        "format": "badge"
      },
      {
        "key": "created_at",
        "label": "Dibuat",
        "format": "date"
      }
    ],
    "fields": [
      {
        "name": "batchId",
        "label": "Batch",
        "type": "relation",
        "required": true,
        "relationPath": "/traceability/batches"
      }
    ],
    "supports": {
      "create": true,
      "edit": false,
      "remove": false,
      "detail": false
    }
  },
  {
    "key": "audit-log",
    "label": "Log Audit",
    "description": "Jejak aktivitas perubahan data di tenant.",
    "path": "/audit-log",
    "kind": "view",
    "columns": [
      {
        "key": "occurred_at",
        "label": "Waktu kejadian",
        "format": "date"
      },
      {
        "key": "action",
        "label": "Aksi",
        "format": "text"
      },
      {
        "key": "entity_table",
        "label": "Tabel entitas",
        "format": "text"
      },
      {
        "key": "entity_id",
        "label": "ID entitas",
        "format": "text"
      }
    ],
    "fields": [],
    "supports": {
      "create": false,
      "edit": false,
      "remove": false,
      "detail": true
    }
  }
];

export const resourceByKey = new Map(resources.map((resource) => [resource.key, resource]));
