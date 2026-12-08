# Omzetly Frontend

Aplikasi web untuk pengguna Omzetly: landing page, register/login, dashboard, dan halaman semua modul usaha. Frontend ini memakai backend Express di `../service_omzetly`.

## Menjalankan

Backend dan frontend memakai port berbeda:

```bash
# Terminal 1 — backend (port 3000)
cd ../service_omzetly
npm run dev

# Terminal 2 — frontend (port 3001)
cd ../fe_omzetly
cp .env.example .env.local   # jika belum ada
npm run dev
```

Frontend otomatis memilih port kosong mulai dari `3001`. Jika `3001` sudah dipakai,
port berikutnya yang tersedia (mis. `3002`) akan dipakai dan URL aktualnya dicetak di terminal.

Buka:

- `http://localhost:3001/` — landing page
- `http://localhost:3001/register` — daftar workspace baru
- `http://localhost:3001/login` — masuk
- `http://localhost:3001/home` — dashboard pengguna
- `http://localhost:3001/modules/products` — contoh halaman modul
- `http://localhost:3000/api-docs/` — Swagger backend

Demo login: `owner@omzetly.demo` / `Password123!`.

## Alur utama

1. **Landing page** menjelaskan produk untuk pemilik usaha, bukan dokumentasi teknis.
2. **Register** membuat tenant/workspace dan user owner melalui `POST /auth/register`, lalu langsung masuk.
3. **Login** menyimpan token di cookie `httpOnly` `omzetly_session` melalui route handler Next.js.
4. **Dashboard `/home`** menampilkan omzet, transaksi, produk terlaris, penjualan terbaru, dan stok menipis.
5. **Semua modul** tersedia di `/modules/[key]` dengan tabel, pencarian, pagination, dan form tambah/ubah/hapus sesuai permission backend.

## Konfigurasi

| Variabel          | Default                        | Keterangan                             |
| ----------------- | ------------------------------ | -------------------------------------- |
| `BACKEND_API_URL` | `http://localhost:3000/api/v1` | Base URL API backend, tanpa `/` akhir  |

## Struktur folder

```text
app/
├── (public)/
│   ├── page.tsx                   # landing page
│   ├── login/page.tsx
│   └── register/page.tsx
├── (app)/
│   ├── layout.tsx                 # AppShell untuk area login
│   ├── home/page.tsx              # dashboard pengguna
│   └── modules/[key]/page.tsx     # semua modul, dipetakan dari OpenAPI
├── api/
│   ├── auth/login/route.ts        # login → backend + cookie httpOnly
│   ├── auth/register/route.ts     # register → backend + cookie httpOnly
│   ├── auth/logout/route.ts       # logout + hapus cookie
│   └── backend/[...path]/route.ts # proxy berotentikasi ke backend
├── layout.tsx
└── globals.css

components/
├── auth/                          # auth shell, login form, register form
├── homepage/                      # hero, dashboard panels, quick actions
├── landing/                       # header, features, steps, CTA, footer
├── layout/                        # app shell, sidebar, topbar, session menu
├── modules/                       # module loader, table, form, manager
└── ui/                            # primitive UI: Button, Card, Input, Badge, dll.

lib/
├── api/                           # backend client, dashboard aggregation, proxy helper
├── auth/                          # normalisasi payload auth
├── modules/                       # generated.ts + types.ts
├── format.ts
├── session.ts
└── env.ts

scripts/
└── generate-resources.mjs         # generate daftar modul dari docs/openapi.json backend
```

## Catatan teknis

- `cacheComponents` aktif. Akses `cookies()` dan `fetch` berada di dalam `<Suspense>`.
- Token tidak dikirim ke browser JS. Route handler Next.js menyimpan token di cookie `httpOnly`, `sameSite=lax`.
- Form modul dibangkitkan dari skema request OpenAPI backend. Jalankan `npm run generate:modules` setelah `docs/openapi.json` backend berubah.
- Angka `NUMERIC` dari backend diterima sebagai string desimal dan diformat di `lib/format.ts`.
- `typedRoutes` aktif; tautan modul dinamis divalidasi dengan cast pada daftar statis sidebar.
- Jalankan `npm run typecheck`, `npm run lint`, dan `npm run build` sebelum commit.
