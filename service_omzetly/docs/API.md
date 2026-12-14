# Omzetly API guide

Ringkas tapi lengkap untuk mencoba API. Spesifikasi mesin-readable ada di [`openapi.json`](openapi.json) dan Swagger UI di `http://localhost:3000/api-docs`; keduanya mencakup semua endpoint `/api/v1` plus endpoint publik/health.

## Alamat dasar

| Kegunaan             | URL                                          |
| -------------------- | -------------------------------------------- |
| Root → Swagger       | `http://localhost:3000/`                     |
| API versi 1          | `http://localhost:3000/api/v1`               |
| Swagger UI           | `http://localhost:3000/api-docs`             |
| Health               | `http://localhost:3000/health`               |
| Readiness (DB)       | `http://localhost:3000/ready`                |
| Verifikasi QR publik | `http://localhost:3000/public/verify/:token` |

Semua contoh di bawah memakai:

```bash
BASE=http://localhost:3000/api/v1
```

## Konvensi umum

- Semua endpoint `/api/v1` membutuhkan header `Authorization: Bearer <accessToken>`, kecuali `auth/refresh`, endpoint publik `/onboarding/*` dan `/public/*`, serta endpoint autentikasi platform yang tidak memakai bearer (`/platform/auth/check`, `/platform/auth/check-email`, `/platform/auth/supabase`, `/platform/auth/refresh`).
- Request body memakai `camelCase`; response mengembalikan baris database (`snake_case`) apa adanya.
- Semua ID adalah UUID. Uang dan kuantitas dikirim sebagai **string desimal** (`"18000.00"`), bukan `number`, agar `NUMERIC` tetap eksak.
- Query list umum: `?page=1&limit=20&sort=created_at&order=desc&search=...`. `limit` maksimal 100. Filter spesifik modul memakai `snake_case`, mis. `?branch_id=...&status=completed`.
- `DELETE` pada master data biasanya soft-delete (misalnya membership menjadi `revoked`); movement stok tidak bisa diubah atau dihapus.
- Header `Idempotency-Key: <string unik>` disarankan untuk semua `POST`/`PATCH`/`DELETE`. Retry dengan key, method, URL, dan body yang sama memutar response asli; key berbeda untuk body sama menghasilkan `409 CONFLICT`. Key kedaluwarsa setelah 60 menit (default).

### Format response

```json
// Sukses
{ "success": true, "data": { "...": "..." }, "meta": { "page": 1, "limit": 20, "total": 12 } }

// Gagal
{ "success": false, "error": { "code": "FORBIDDEN", "message": "..." }, "requestId": "uuid" }
```

Kode error: `BAD_REQUEST` (400), `UNAUTHORIZED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `CONFLICT` (409), `VALIDATION_ERROR` / `UNPROCESSABLE` (422), `RATE_LIMITED` (429), `DATABASE_ERROR` / `INTERNAL_ERROR` (500).

## Autentikasi & tenant

> `POST /auth/register` dan `POST /auth/login` lama sudah **dinonaktifkan** dan mengembalikan `410 GONE`. Backend tidak lagi menerbitkan token tenant dari email/password saja.

Alur yang dipakai aplikasi:

1. **Registrasi kasir** memakai `/onboarding/register`, verifikasi/OTP, lalu finalisasi profil dan paket. Registrasi tidak menerbitkan sesi; pengguna diarahkan ke halaman login.
2. **Login kasir** memvalidasi kredensial, mengirim OTP Supabase, lalu menukar sesi yang sudah terverifikasi lewat `/onboarding/oauth/complete`.
3. **Login admin** memakai `/platform/auth/check` (validasi kredensial tanpa token), lalu OTP/Google, lalu `/platform/auth/supabase`. Token platform hanya terbit setelah token Supabase terverifikasi dan email terdaftar di `platform_admins`.
4. `POST /auth/refresh` memutar refresh token dan menerbitkan pasangan baru.
5. `POST /auth/switch-tenant` menerbitkan token untuk membership lain.
6. `POST /auth/logout` mencabut refresh token.

Contoh memakai refresh token dari sesi aplikasi:

```bash
REFRESH="<refreshToken dari sesi>"

TOKEN=$(curl -sS -X POST "$BASE/auth/refresh" \
  -H 'Content-Type: application/json' \
  -d "{\"refreshToken\":\"$REFRESH\"}" | jq -r .data.accessToken)

curl -sS "$BASE/auth/me" -H "Authorization: Bearer $TOKEN"
curl -sS "$BASE/tenants/me" -H "Authorization: Bearer $TOKEN"
```

RLS membatasi setiap query ke tenant pada token. Mengakses UUID tenant lain akan terlihat seperti `404 NOT_FOUND`, bukan bocor data.

## RBAC singkat

| Role              | Kemampuan utama                                                                                           |
| ----------------- | --------------------------------------------------------------------------------------------------------- |
| `owner`, `admin`  | Semua resource (termasuk members & audit)                                                                 |
| `manager`         | Operasional harian + master data + reports/forecasts/recommendations; tidak mengelola member/tenant/audit |
| `cashier`         | Baca produk, buat/baca penjualan, baca report & traceability                                              |
| `inventory_staff` | Baca produk, kelola ingredient/recipe/stok/pembelian/waste, baca sales & traceability                     |
| `viewer`          | Read-only untuk semua resource                                                                            |

Contoh: user `viewer` bisa `GET /products`, tetapi `POST /products` menghasilkan `403 FORBIDDEN`.

## Contoh ID data demo

Data seed (`npm run seed`) memakai ID tetap ini, jadi contoh bisa langsung dicoba:

| Objek                   | ID                                     |
| ----------------------- | -------------------------------------- |
| Tenant                  | `11111111-1111-4111-8111-111111111111` |
| User owner              | `22222222-2222-4222-8222-222222222222` |
| Branch `Cabang Utama`   | `44444444-4444-4444-8444-444444444444` |
| Produk `Kopi Susu`      | `dddd0001-0000-4000-8000-000000000001` |
| Produk `Roti Bakar`     | `dddd0002-0000-4000-8000-000000000002` |
| Ingredient `Kopi Bubuk` | `eeee0001-0000-4000-8000-000000000001` |
| Unit `Gram`             | `aaaa0001-0000-4000-8000-000000000001` |
| Location `Gudang Utama` | `11110001-0000-4000-8000-000000000001` |
| Supplier `Sumber Rasa`  | `22220001-0000-4000-8000-000000000001` |

## Master data

Endpoint master data dengan pola CRUD lengkap (`GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `DELETE /:id`):

`/branches`, `/units`, `/unit-conversions`, `/categories`, `/products`, `/ingredients`, `/recipes`, `/locations`, `/suppliers`, `/purchase-orders`, `/goods-receipts`, `/expense-categories`, `/expenses`, `/memberships`, `/traceability/certifications`, `/traceability/batches`, `/traceability/batch-ingredients`.

```bash
# List + filter + pagination
curl -sS "$BASE/products?search=kopi&page=1&limit=10" \
  -H "Authorization: Bearer $TOKEN"

# Create
curl -sS -X POST "$BASE/products" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: product-demo-001' \
  -d '{"categoryId":"cccc0001-0000-4000-8000-000000000001","sku":"DRK-002","name":"Kopi Hitam","salePrice":"15000.00"}'
```

Catatan: field body diubah ke snake_case oleh `onBeforeCreate` tiap modul; lihat schema modul bila ragu.

## Penjualan

`POST /sales` membuat sale, lines, payments, dan stock movement secara atomik. Jika `locationId` tidak diisi, backend memilih lokasi aktif dengan stok terbesar. Harga/COGS dihitung dari recipe bila `costAmount` tidak diberikan.

```bash
SALE=$(curl -sS -X POST "$BASE/sales" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: sale-demo-001' \
  -d '{
    "branchId":"44444444-4444-4444-8444-444444444444",
    "receiptNumber":"DEMO-SALE-001",
    "channel":"in_store",
    "lines":[{
      "productId":"dddd0001-0000-4000-8000-000000000001",
      "quantity":"2",
      "unitPrice":"18000.00"
    }],
    "payments":[{"method":"cash","amount":"36000.00"}]
  }')
echo "$SALE"

SALE_ID=$(printf '%s' "$SALE" | jq -r .data.id)
curl -sS "$BASE/sales/$SALE_ID" -H "Authorization: Bearer $TOKEN"
curl -sS "$BASE/sales?status=completed" -H "Authorization: Bearer $TOKEN"

# Membatalkan: stok dikembalikan lewat movement return_in (bukan delete)
curl -sS -X POST "$BASE/sales/$SALE_ID/void" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Idempotency-Key: sale-demo-001-void'
```

Perlu `sales:delete` untuk void (owner/admin/manager).

## Pembelian & penerimaan barang

```bash
curl -sS -X POST "$BASE/purchase-orders" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "branchId":"44444444-4444-4444-8444-444444444444",
    "supplierId":"22220001-0000-4000-8000-000000000001",
    "orderNumber":"PO-DEMO-001",
    "status":"ordered",
    "lines":[{
      "ingredientId":"eeee0001-0000-4000-8000-000000000001",
      "orderedQuantity":"1000",
      "unitId":"aaaa0001-0000-4000-8000-000000000001",
      "unitCost":"0.45"
    }]
  }'

curl -sS -X POST "$BASE/goods-receipts" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: receipt-demo-001' \
  -d '{
    "branchId":"44444444-4444-4444-8444-444444444444",
    "locationId":"11110001-0000-4000-8000-000000000001",
    "receiptNumber":"GR-DEMO-001",
    "lines":[{
      "ingredientId":"eeee0001-0000-4000-8000-000000000001",
      "receivedQuantity":"1000",
      "unitId":"aaaa0001-0000-4000-8000-000000000001",
      "unitCost":"0.45"
    }]
  }'
```

## Waste & penyesuaian stok

```bash
curl -sS -X POST "$BASE/waste-events" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: waste-demo-001' \
  -d '{
    "branchId":"44444444-4444-4444-8444-444444444444",
    "locationId":"11110001-0000-4000-8000-000000000001",
    "eventNumber":"WST-DEMO-001",
    "reason":"spoilage",
    "lines":[{
      "ingredientId":"eeee0001-0000-4000-8000-000000000001",
      "quantity":"10",
      "unitId":"aaaa0001-0000-4000-8000-000000000001",
      "estimatedUnitCost":"0.45"
    }]
  }'

curl -sS -X POST "$BASE/inventory/adjustments" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: adjust-demo-001' \
  -d '{
    "branchId":"44444444-4444-4444-8444-444444444444",
    "locationId":"11110001-0000-4000-8000-000000000001",
    "ingredientId":"eeee0001-0000-4000-8000-000000000001",
    "movementType":"adjustment_in",
    "quantity":"25",
    "unitCost":"0.45"
  }'

curl -sS "$BASE/inventory/movements?movement_type=sale_consumption" -H "Authorization: Bearer $TOKEN"
curl -sS "$BASE/inventory/balances" -H "Authorization: Bearer $TOKEN"
```

`quantity` pada adjustment boleh negatif (mis. `"-5"`) dengan `movementType: "adjustment_out"`.

## Laporan

```bash
curl -sS "$BASE/reports/daily?fromDate=2026-01-01T00:00:00Z&toDate=2026-12-31T23:59:59Z" \
  -H "Authorization: Bearer $TOKEN"
curl -sS "$BASE/reports/product-margin" -H "Authorization: Bearer $TOKEN"
curl -sS "$BASE/reports/top-products?limit=5" -H "Authorization: Bearer $TOKEN"
curl -sS "$BASE/reports/inventory-valuation" -H "Authorization: Bearer $TOKEN"
curl -sS "$BASE/reports/low-stock" -H "Authorization: Bearer $TOKEN"
```

## Forecast & rekomendasi

```bash
curl -sS -X POST "$BASE/forecasts/generate" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: forecast-demo-001' \
  -d '{
    "branchId":"44444444-4444-4444-8444-444444444444",
    "productIds":["dddd0001-0000-4000-8000-000000000001"],
    "windowDays":30,
    "horizonDays":7,
    "method":"moving_average"
  }'

curl -sS "$BASE/forecasts/runs" -H "Authorization: Bearer $TOKEN"

curl -sS -X POST "$BASE/recommendations/generate" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: recommendation-demo-001' \
  -d '{"branchId":"44444444-4444-4444-8444-444444444444"}'

curl -sS "$BASE/recommendations?status=new" -H "Authorization: Bearer $TOKEN"
```

## Traceability & QR publik

Token QR hanya dikembalikan **sekali** saat dibuat; database menyimpan hash SHA-256-nya. Endpoint publik memakai fungsi `SECURITY DEFINER` yang hanya mengembalikan data terverifikasi (tanpa biaya/ID internal).

```bash
BATCH=$(curl -sS -X POST "$BASE/traceability/batches" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "branchId":"44444444-4444-4444-8444-444444444444",
    "productId":"dddd0001-0000-4000-8000-000000000001",
    "batchCode":"BATCH-DEMO-001",
    "producedAt":"2026-11-27T08:00:00Z",
    "quantity":"50",
    "status":"released"
  }')
BATCH_ID=$(printf '%s' "$BATCH" | jq -r .data.id)

QR=$(curl -sS -X POST "$BASE/traceability/qr-tokens" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"batchId\":\"$BATCH_ID\"}")
QR_TOKEN=$(printf '%s' "$QR" | jq -r .data.token)
QR_ID=$(printf '%s' "$QR" | jq -r .data.id)

curl -sS "http://localhost:3000/public/verify/$QR_TOKEN"
curl -sS -X POST "$BASE/traceability/qr-tokens/$QR_ID/revoke" -H "Authorization: Bearer $TOKEN"
curl -i -sS "http://localhost:3000/public/verify/$QR_TOKEN"   # 404 setelah dicabut
```

## Audit

```bash
curl -sS "$BASE/audit-log?limit=20" -H "Authorization: Bearer $TOKEN"
```

Audit ditulis dalam transaksi request yang sama dengan perubahan data, sehingga tidak ada audit tanpa perubahan yang tersimpan.
