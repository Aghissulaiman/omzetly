# Omzetly Service

Backend multi-tenant untuk operasi F&B (penjualan, pembelian, inventory, biaya, waste, forecasting, rekomendasi, dan traceability) berbasis **Express 5 + TypeScript + PostgreSQL 15+**.

## Ringkasan arsitektur

```
service_omzetly/
├── database/
│   ├── migrations/        # SQL migrasi versi (001, 002, ...)
│   └── seeds/             # Data demo idempoten
├── docs/                  # openapi.json + panduan API
├── src/
│   ├── app.ts             # Komposisi Express (middleware global, health, docs)
│   ├── server.ts          # Entry point + graceful shutdown
│   ├── config/            # Env (zod-validated) & konstanta domain/RBAC
│   ├── common/            # Router CRUD, error, response, audit, validasi
│   ├── controllers/       # Request handler (HTTP adapter per domain + CRUD generik)
│   ├── database/          # Pool, AsyncLocalStorage context, transaksi, repository, runner
│   ├── middleware/        # Auth, RBAC, RLS transaction, idempotency, rate limit
│   ├── modules/           # Satu folder per domain: schema → service → routes
│   ├── routes/            # Mount semua modul di /api/v1
│   └── types/             # Augmentasi tipe Express
└── tests/                 # Unit test (vitest)
```

Prinsip yang dipakai:

- **Satu request = satu transaksi PostgreSQL.** `requestTransaction` membuka `BEGIN`, menyetel `search_path` dan `app.tenant_id`, lalu commit/rollback saat response selesai.
- **RLS sebagai pertahanan kedua.** Setiap tabel operational memakai policy `tenant_id = app.current_tenant_id()`; backend tidak pernah mengandalkan filter manual saja. View pelaporan memakai `security_invoker = true`.
- **Numerik eksak.** Uang dan kuantitas dikirim sebagai string desimal, disimpan sebagai `NUMERIC`, tidak pernah sebagai `float`.
- **Ledger stok append-only.** `stock_movements` tidak bisa di-update/di-delete; pembatalan memakai movement kompensasi.
- **Policy-based authorization.** Role `owner/admin/manager/cashier/inventory_staff/viewer` dipetakan ke permission `resource:action`.
- **Idempotent write.** Header `Idempotency-Key` menyimpan & memutar ulang response untuk retry yang sama.
- **Pemisahan layer.** `routes` hanya path + middleware, `controllers` adaptor request/response, `services` logika bisnis, `repository` akses SQL.

## Menjalankan

Butuh Node.js **>= 22.13** dan PostgreSQL **15+**.

```bash
cp .env.example .env                 # isi secret JWT untuk produksi
docker compose up -d                 # atau gunakan PostgreSQL lokal
npm install
npm run migrate                      # + npm run migrate:status
npm run seed                         # opsional, data demo
npm run dev                          # http://localhost:3000
```

Di mode development, jika `PORT` (default `3000`) sudah dipakai, service otomatis mencoba
port berikutnya yang kosong (`3001`, `3002`, ...) dan port aktualnya dicetak di log.
Di production service tetap fail fast bila port tidak tersedia.

Produksi:

```bash
npm run build && npm start
```

Demo login: `owner@omzetly.demo` / `Password123!`

## Script

| Script | Fungsi |
| --- | --- |
| `npm run dev` | Watch mode dengan `tsx` |
| `npm run build` | Compile TypeScript ke `dist/` |
| `npm run typecheck` | Cek tipe tanpa emit |
| `npm run migrate` / `npm run migrate:status` | Jalankan / cek migrasi SQL |
| `npm run seed` | Muat data demo (idempoten) |
| `npm test` / `npm run test:watch` | Unit test (Vitest) / watch mode |
| `npm run lint` / `npm run lint:fix` | ESLint |
| `npm run format` / `npm run format:check` | Prettier |

## Endpoint

Dokumentasi interaktif: **`http://localhost:3000/api-docs`** — atau cukup buka `http://localhost:3000/` karena root otomatis redirect ke Swagger. Spesifikasi mencakup seluruh endpoint `/api/v1` plus endpoint publik/health (sumber: [`docs/openapi.json`](docs/openapi.json)).
Ringkasan dan contoh request: [`docs/API.md`](docs/API.md).

Grup endpoint utama di `/api/v1`:

> `/auth/register` dan `/auth/login` lama sudah dinonaktifkan (410 GONE). Registrasi memakai `/onboarding/*`; login kasir dan admin memakai Supabase Auth + OTP sebelum backend menerbitkan token.

| Grup | Path |
| --- | --- |
| Autentikasi | `/auth/refresh`, `/auth/me`, `/auth/switch-tenant`, `/auth/logout`, `/onboarding/*`, `/platform/auth/*` |
| Tenant & member | `/tenants/me`, `/tenants/members`, `/memberships` |
| Master data | `/branches`, `/units`, `/unit-conversions`, `/categories`, `/products`, `/ingredients`, `/recipes`, `/locations`, `/suppliers` |
| Purchasing | `/purchase-orders`, `/goods-receipts` |
| Penjualan | `/sales`, `/sales/:id/void` |
| Inventory | `/inventory/movements`, `/inventory/balances`, `/inventory/adjustments` |
| Biaya & waste | `/expense-categories`, `/expenses`, `/waste-events` |
| Laporan | `/reports/daily`, `/reports/product-margin`, `/reports/top-products`, `/reports/inventory-valuation`, `/reports/low-stock` |
| Forecast & rekomendasi | `/forecasts/generate`, `/forecasts/runs`, `/recommendations/generate`, `/recommendations` |
| Traceability | `/traceability/certifications`, `/traceability/batches`, `/traceability/batch-ingredients`, `/traceability/qr-tokens` |
| Audit | `/audit-log` |
| Publik (tanpa auth) | `/public/verify/:token` |

Semua endpoint master data mendukung `?page`, `?limit`, `?sort`, `?order`, `?search`, serta filter spesifik modul.

## Format response

```json
{ "success": true, "data": {}, "meta": { "page": 1, "limit": 20, "total": 12 } }
{ "success": false, "error": { "code": "FORBIDDEN", "message": "..." }, "requestId": "uuid" }
```

## Catatan keamanan

- Access token JWT 15 menit; refresh token 7 hari disimpan sebagai SHA-256 di `auth_refresh_tokens` dan bisa di-revoke.
- Password di-hash dengan bcrypt (cost configurable).
- `helmet`, `cors` whitelist, dan rate limiting (global + endpoint auth) aktif by default.
- Endpoint verifikasi QR memakai fungsi `SECURITY DEFINER` yang hanya mengembalikan data publik terverifikasi (tanpa bahan rahasia, biaya, atau ID internal).
- Ganti kedua secret JWT sebelum produksi; aplikasi menolak start jika masih memakai secret development saat `NODE_ENV=production`.
