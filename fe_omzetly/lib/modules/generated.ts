// Generated from service_omzetly/docs/openapi.json — do not edit manually.
import type { ResourceConfig } from "./types";

export const resources: ResourceConfig[] = [
  {
    "key": "tenants-me",
    "label": "Profil Tenant",
    "description": "Ambil tenant aktif",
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
        "label": "Legal name",
        "format": "text"
      },
      {
        "key": "business_type",
        "label": "Business type",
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
    "description": "Daftar anggota tenant",
    "path": "/tenants/members",
    "kind": "view",
    "columns": [
      {
        "key": "display_name",
        "label": "Display name",
        "format": "text"
      },
      {
        "key": "email",
        "label": "Email",
        "format": "text"
      },
      {
        "key": "role",
        "label": "Role",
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
    "description": "List Membership",
    "path": "/memberships",
    "kind": "crud",
    "columns": [
      {
        "key": "id",
        "label": "Id",
        "format": "mono"
      },
      {
        "key": "userId",
        "label": "User Id",
        "format": "text"
      },
      {
        "key": "role",
        "label": "Role",
        "format": "badge"
      },
      {
        "key": "status",
        "label": "Status",
        "format": "badge"
      }
    ],
    "fields": [
      {
        "name": "userId",
        "label": "User Id",
        "type": "relation",
        "required": true
      },
      {
        "name": "role",
        "label": "Role",
        "type": "select",
        "options": [
          {
            "value": "owner",
            "label": "Owner"
          },
          {
            "value": "admin",
            "label": "Admin"
          },
          {
            "value": "manager",
            "label": "Manager"
          },
          {
            "value": "cashier",
            "label": "Cashier"
          },
          {
            "value": "inventory_staff",
            "label": "Inventory staff"
          },
          {
            "value": "viewer",
            "label": "Viewer"
          }
        ],
        "required": true
      },
      {
        "name": "status",
        "label": "Status",
        "type": "select",
        "options": [
          {
            "value": "active",
            "label": "Active"
          },
          {
            "value": "invited",
            "label": "Invited"
          }
        ],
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
    "key": "branches",
    "label": "Cabang",
    "description": "List Branch",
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
        "label": "Address",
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
        "label": "Timezone",
        "type": "text",
        "required": false
      },
      {
        "name": "isActive",
        "label": "Aktif",
        "type": "boolean",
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
    "key": "units",
    "label": "Satuan",
    "description": "List Unit",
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
            "label": "Mass"
          },
          {
            "value": "volume",
            "label": "Volume"
          },
          {
            "value": "count",
            "label": "Count"
          },
          {
            "value": "length",
            "label": "Length"
          },
          {
            "value": "other",
            "label": "Other"
          }
        ],
        "required": true
      },
      {
        "name": "isBase",
        "label": "Satuan dasar",
        "type": "boolean",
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
    "key": "unit-conversions",
    "label": "Konversi Satuan",
    "description": "List UnitConversion",
    "path": "/unit-conversions",
    "kind": "crud",
    "columns": [
      {
        "key": "id",
        "label": "Id",
        "format": "mono"
      },
      {
        "key": "fromUnitId",
        "label": "Satuan asal",
        "format": "text"
      },
      {
        "key": "toUnitId",
        "label": "Satuan tujuan",
        "format": "text"
      },
      {
        "key": "factor",
        "label": "Factor",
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
        "label": "Factor",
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
    "description": "List Category",
    "path": "/categories",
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
      },
      {
        "name": "parentId",
        "label": "Parent Id",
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
    "description": "List Product",
    "path": "/products",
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
      }
    ],
    "fields": [
      {
        "name": "sku",
        "label": "SKU",
        "type": "text",
        "required": false
      },
      {
        "name": "name",
        "label": "Nama",
        "type": "textarea",
        "required": true
      },
      {
        "name": "categoryId",
        "label": "Kategori",
        "type": "relation",
        "required": false,
        "relationPath": "/categories"
      },
      {
        "name": "description",
        "label": "Deskripsi",
        "type": "textarea",
        "required": false
      },
      {
        "name": "salePrice",
        "label": "Harga jual",
        "type": "number",
        "required": false
      },
      {
        "name": "isActive",
        "label": "Aktif",
        "type": "boolean",
        "required": false
      },
      {
        "name": "trackInventory",
        "label": "Lacak stok",
        "type": "boolean",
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
    "key": "ingredients",
    "label": "Ingredient",
    "description": "List Ingredient",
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
      }
    ],
    "fields": [
      {
        "name": "name",
        "label": "Nama",
        "type": "textarea",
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
        "label": "Average Unit Cost",
        "type": "number",
        "required": false
      },
      {
        "name": "shelfLifeDays",
        "label": "Shelf Life Days",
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
    "description": "List Recipe",
    "path": "/recipes",
    "kind": "crud",
    "columns": [],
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
        "label": "Ingredient",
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
        "label": "Expected Yield",
        "type": "number",
        "required": false
      },
      {
        "name": "validFrom",
        "label": "Valid From",
        "type": "datetime",
        "required": false
      },
      {
        "name": "validUntil",
        "label": "Valid Until",
        "type": "datetime",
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
    "description": "List Location",
    "path": "/locations",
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
    "key": "suppliers",
    "label": "Supplier",
    "description": "List Supplier",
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
      }
    ],
    "fields": [
      {
        "name": "name",
        "label": "Nama",
        "type": "textarea",
        "required": true
      },
      {
        "name": "contactName",
        "label": "Contact Name",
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
        "name": "email",
        "label": "Email",
        "type": "text",
        "required": false
      },
      {
        "name": "address",
        "label": "Address",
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
    "key": "expense-categories",
    "label": "Kategori Biaya",
    "description": "List ExpenseCategory",
    "path": "/expense-categories",
    "kind": "crud",
    "columns": [
      {
        "key": "id",
        "label": "Id",
        "format": "mono"
      },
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
    "description": "List Expense",
    "path": "/expenses",
    "kind": "crud",
    "columns": [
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
        "key": "expense_date",
        "label": "Expense date",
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
        "name": "categoryId",
        "label": "Kategori",
        "type": "relation",
        "required": false,
        "relationPath": "/categories"
      },
      {
        "name": "expenseNumber",
        "label": "Expense Number",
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
        "label": "Spent At",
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
            "label": "Cash"
          },
          {
            "value": "bank_transfer",
            "label": "Bank transfer"
          },
          {
            "value": "card",
            "label": "Card"
          },
          {
            "value": "e_wallet",
            "label": "E wallet"
          },
          {
            "value": "other",
            "label": "Other"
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
            "label": "Posted"
          }
        ],
        "required": false
      },
      {
        "name": "vendorName",
        "label": "Vendor Name",
        "type": "textarea",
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
    "label": "Purchase Order",
    "description": "Daftar purchase order",
    "path": "/purchase-orders",
    "kind": "crud",
    "columns": [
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
        "name": "supplierId",
        "label": "Supplier",
        "type": "relation",
        "required": false,
        "relationPath": "/suppliers"
      },
      {
        "name": "orderNumber",
        "label": "Order Number",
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
            "label": "Ordered"
          }
        ],
        "required": false
      },
      {
        "name": "orderedAt",
        "label": "Ordered At",
        "type": "datetime",
        "required": false
      },
      {
        "name": "expectedAt",
        "label": "Expected At",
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
        "label": "Item penjualan",
        "type": "json",
        "required": false,
        "jsonType": "array"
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
    "description": "Daftar goods receipt",
    "path": "/goods-receipts",
    "kind": "crud",
    "columns": [
      {
        "key": "received_at",
        "label": "Received at",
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
        "label": "Receipt Number",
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
            "label": "Posted"
          }
        ],
        "required": false
      },
      {
        "name": "receivedAt",
        "label": "Received At",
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
        "label": "Item penjualan",
        "type": "json",
        "required": true,
        "jsonType": "array"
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
    "description": "Daftar penjualan",
    "path": "/sales",
    "kind": "crud",
    "columns": [
      {
        "key": "status",
        "label": "Status",
        "format": "badge"
      },
      {
        "key": "channel",
        "label": "Channel",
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
        "name": "receiptNumber",
        "label": "Receipt Number",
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
            "label": "Completed"
          }
        ],
        "required": false
      },
      {
        "name": "channel",
        "label": "Channel",
        "type": "select",
        "options": [
          {
            "value": "in_store",
            "label": "In store"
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
            "label": "Other"
          }
        ],
        "required": false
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
        "jsonType": "array"
      },
      {
        "name": "payments",
        "label": "Pembayaran",
        "type": "json",
        "required": false,
        "jsonType": "array"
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
    "label": "Waste",
    "description": "Daftar waste event",
    "path": "/waste-events",
    "kind": "crud",
    "columns": [
      {
        "key": "waste_date",
        "label": "Waste date",
        "format": "date"
      },
      {
        "key": "reason",
        "label": "Reason",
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
        "label": "Event Number",
        "type": "text",
        "required": true
      },
      {
        "name": "occurredAt",
        "label": "Occurred At",
        "type": "datetime",
        "required": false
      },
      {
        "name": "reason",
        "label": "Reason",
        "type": "select",
        "options": [
          {
            "value": "expired",
            "label": "Expired"
          },
          {
            "value": "overproduction",
            "label": "Overproduction"
          },
          {
            "value": "spoilage",
            "label": "Spoilage"
          },
          {
            "value": "damage",
            "label": "Damage"
          },
          {
            "value": "quality_issue",
            "label": "Quality issue"
          },
          {
            "value": "other",
            "label": "Other"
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
            "label": "Posted"
          }
        ],
        "required": false
      },
      {
        "name": "lines",
        "label": "Item penjualan",
        "type": "json",
        "required": true,
        "jsonType": "array"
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
    "description": "Daftar stock movement (append-only)",
    "path": "/inventory/movements",
    "kind": "view",
    "columns": [
      {
        "key": "created_at",
        "label": "Created at",
        "format": "date"
      },
      {
        "key": "movement_type",
        "label": "Movement type",
        "format": "text"
      },
      {
        "key": "quantity",
        "label": "Jumlah",
        "format": "text"
      },
      {
        "key": "product_id",
        "label": "Product id",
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
    "key": "inventory-balances",
    "label": "Saldo Stok",
    "description": "Daftar saldo stok saat ini",
    "path": "/inventory/balances",
    "kind": "view",
    "columns": [
      {
        "key": "product_name_snapshot",
        "label": "Product name snapshot",
        "format": "text"
      },
      {
        "key": "quantity_on_hand",
        "label": "Quantity on hand",
        "format": "text"
      },
      {
        "key": "reserved_quantity",
        "label": "Reserved quantity",
        "format": "text"
      },
      {
        "key": "available_quantity",
        "label": "Available quantity",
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
    "key": "reports-daily",
    "label": "Laporan Harian",
    "description": "Ringkasan penjualan, biaya, dan waste harian",
    "path": "/reports/daily",
    "kind": "view",
    "columns": [
      {
        "key": "business_date",
        "label": "Business date",
        "format": "date"
      },
      {
        "key": "transaction_count",
        "label": "Transaction count",
        "format": "text"
      },
      {
        "key": "net_sales",
        "label": "Net sales",
        "format": "currency"
      },
      {
        "key": "estimated_waste_loss",
        "label": "Estimated waste loss",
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
    "description": "Margin produk harian",
    "path": "/reports/product-margin",
    "kind": "view",
    "columns": [
      {
        "key": "product_name_snapshot",
        "label": "Product name snapshot",
        "format": "text"
      },
      {
        "key": "net_sales",
        "label": "Net sales",
        "format": "currency"
      },
      {
        "key": "cost_of_goods_sold",
        "label": "Cost of goods sold",
        "format": "currency"
      },
      {
        "key": "gross_profit",
        "label": "Gross profit",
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
    "description": "Produk terlaris",
    "path": "/reports/top-products",
    "kind": "view",
    "columns": [
      {
        "key": "product_name_snapshot",
        "label": "Product name snapshot",
        "format": "text"
      },
      {
        "key": "units_sold",
        "label": "Units sold",
        "format": "text"
      },
      {
        "key": "net_sales",
        "label": "Net sales",
        "format": "currency"
      },
      {
        "key": "gross_profit",
        "label": "Gross profit",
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
    "description": "Valuasi stok pada average cost",
    "path": "/reports/inventory-valuation",
    "kind": "view",
    "columns": [
      {
        "key": "product_name_snapshot",
        "label": "Product name snapshot",
        "format": "text"
      },
      {
        "key": "quantity_on_hand",
        "label": "Quantity on hand",
        "format": "text"
      },
      {
        "key": "average_cost",
        "label": "Average cost",
        "format": "currency"
      },
      {
        "key": "total_value",
        "label": "Total value",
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
    "key": "reports-low-stock",
    "label": "Stok Menipis",
    "description": "Ingredient di bawah reorder point",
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
        "label": "Quantity on hand",
        "format": "text"
      },
      {
        "key": "reorder_point",
        "label": "Reorder point",
        "format": "text"
      },
      {
        "key": "target_stock",
        "label": "Target stock",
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
    "label": "Riwayat Forecast",
    "description": "Daftar forecast run",
    "path": "/forecasts/runs",
    "kind": "view",
    "columns": [
      {
        "key": "created_at",
        "label": "Created at",
        "format": "date"
      },
      {
        "key": "status",
        "label": "Status",
        "format": "badge"
      },
      {
        "key": "horizon_days",
        "label": "Horizon days",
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
    "description": "Daftar rekomendasi",
    "path": "/recommendations",
    "kind": "view",
    "columns": [
      {
        "key": "title",
        "label": "Title",
        "format": "text"
      },
      {
        "key": "recommendation_type",
        "label": "Recommendation type",
        "format": "text"
      },
      {
        "key": "priority",
        "label": "Priority",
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
      "edit": true,
      "remove": false,
      "detail": true
    }
  },
  {
    "key": "traceability-certifications",
    "label": "Sertifikasi",
    "description": "List Certification",
    "path": "/traceability/certifications",
    "kind": "crud",
    "columns": [
      {
        "key": "id",
        "label": "Id",
        "format": "mono"
      },
      {
        "key": "supplierId",
        "label": "Supplier",
        "format": "text"
      },
      {
        "key": "certificationName",
        "label": "Certification Name",
        "format": "text"
      },
      {
        "key": "certificateNumber",
        "label": "Certificate Number",
        "format": "text"
      },
      {
        "key": "issuer",
        "label": "Issuer",
        "format": "text"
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
        "label": "Certification Name",
        "type": "textarea",
        "required": true
      },
      {
        "name": "certificateNumber",
        "label": "Certificate Number",
        "type": "text",
        "required": false
      },
      {
        "name": "issuer",
        "label": "Issuer",
        "type": "textarea",
        "required": false
      },
      {
        "name": "issuedAt",
        "label": "Issued At",
        "type": "datetime",
        "required": false
      },
      {
        "name": "expiresAt",
        "label": "Expires At",
        "type": "datetime",
        "required": false
      },
      {
        "name": "documentUri",
        "label": "Document Uri",
        "type": "textarea",
        "required": false
      },
      {
        "name": "verificationStatus",
        "label": "Verification Status",
        "type": "select",
        "options": [
          {
            "value": "unverified",
            "label": "Unverified"
          },
          {
            "value": "pending",
            "label": "Pending"
          },
          {
            "value": "verified",
            "label": "Verified"
          },
          {
            "value": "rejected",
            "label": "Rejected"
          },
          {
            "value": "expired",
            "label": "Expired"
          }
        ],
        "required": false
      },
      {
        "name": "verificationNotes",
        "label": "Verification Notes",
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
    "label": "Batch",
    "description": "List Batch",
    "path": "/traceability/batches",
    "kind": "crud",
    "columns": [
      {
        "key": "id",
        "label": "Id",
        "format": "mono"
      },
      {
        "key": "branchId",
        "label": "Cabang",
        "format": "text"
      },
      {
        "key": "productId",
        "label": "Produk",
        "format": "text"
      },
      {
        "key": "batchCode",
        "label": "Batch Code",
        "format": "text"
      },
      {
        "key": "producedAt",
        "label": "Produced At",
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
        "name": "productId",
        "label": "Produk",
        "type": "relation",
        "required": true,
        "relationPath": "/products"
      },
      {
        "name": "batchCode",
        "label": "Batch Code",
        "type": "text",
        "required": true
      },
      {
        "name": "producedAt",
        "label": "Produced At",
        "type": "datetime",
        "required": true
      },
      {
        "name": "expiresAt",
        "label": "Expires At",
        "type": "datetime",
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
            "label": "Released"
          },
          {
            "value": "recalled",
            "label": "Recalled"
          },
          {
            "value": "expired",
            "label": "Expired"
          }
        ],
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
    "key": "traceability-batch-ingredients",
    "label": "Komposisi Batch",
    "description": "List BatchIngredient",
    "path": "/traceability/batch-ingredients",
    "kind": "crud",
    "columns": [
      {
        "key": "id",
        "label": "Id",
        "format": "mono"
      },
      {
        "key": "batchId",
        "label": "Batch",
        "format": "text"
      },
      {
        "key": "ingredientId",
        "label": "Ingredient",
        "format": "text"
      },
      {
        "key": "ingredientLotId",
        "label": "Ingredient Lot Id",
        "format": "text"
      },
      {
        "key": "quantityUsed",
        "label": "Quantity Used",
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
        "label": "Ingredient",
        "type": "relation",
        "required": true,
        "relationPath": "/ingredients"
      },
      {
        "name": "ingredientLotId",
        "label": "Ingredient Lot Id",
        "type": "relation",
        "required": false
      },
      {
        "name": "quantityUsed",
        "label": "Quantity Used",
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
    "label": "QR Token",
    "description": "Daftar QR token batch",
    "path": "/traceability/qr-tokens",
    "kind": "crud",
    "columns": [
      {
        "key": "id",
        "label": "Id",
        "format": "mono"
      },
      {
        "key": "batchId",
        "label": "Batch",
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
    "label": "Audit Log",
    "description": "Query audit log tenant",
    "path": "/audit-log",
    "kind": "view",
    "columns": [
      {
        "key": "created_at",
        "label": "Created at",
        "format": "date"
      },
      {
        "key": "action",
        "label": "Action",
        "format": "text"
      },
      {
        "key": "entity",
        "label": "Entity",
        "format": "text"
      },
      {
        "key": "entity_id",
        "label": "Entity id",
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
