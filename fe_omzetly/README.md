# Omzetly Admin Console (`fe_omzetly`)

Frontend web untuk **admin platform Omzetly** (console internal). Aplikasi ini dipakai untuk memantau operasional platform, mengelola tiket support, akun/tenant, billing, broadcast pengumuman, audit admin, serta pengaturan platform.

> Catatan: aplikasi owner/tenant-facing yang terpisah ada di `../cashier_omzetly`. `fe_omzetly` ini berfokus pada kebutuhan admin platform.

## Menjalankan

Backend dan frontend memakai port berbeda.

```bash
# Terminal 1 - backend (port 3000)
cd ../service_omzetly
npm run dev

# Terminal 2 - frontend admin console (port 3001)
cd ../fe_omzetly
cp .env.example .env.local   # jika belum ada
npm run dev
```

Frontend otomatis memilih port kosong mulai dari `3001`. Jika `3001` sudah dipakai, port berikutnya yang tersedia akan dipakai dan URL aktualnya dicetak di terminal.

Buka:

- `http://localhost:3001/` - redirect ke halaman login admin
- `http://localhost:3001/login` - masuk console admin
- `http://localhost:3001/home` - ringkasan platform
- `http://localhost:3001/tickets` - tiket support (filter, assign, thread/catatan internal)
- `http://localhost:3001/announcements` - pengumuman massal (buat, target, jadwal, preview, riwayat)
- `http://localhost:3001/audit` - audit log admin (filter, detail perubahan, export CSV)
- `http://localhost:3001/settings` - pengaturan platform/paket/feature flags
- `http://localhost:3000/api-docs/` - Swagger backend

## Alur utama (admin console)

1. **Login** (`/login`) menyimpan token di cookie `httpOnly` `omzetly_admin_session` melalui route handler Next.js. Cookie ini terpisah dari cookie sesi tenant `omzetly_session` milik `cashier_omzetly`, sehingga kedua aplikasi tidak saling menimpa sesi.
2. **Guard session**: area `/ (app)` hanya bisa diakses jika session valid; tanpa session user diarahkan ke `/login`.
3. **RBAC navigasi**: menu disaring berdasarkan role admin (pola sama dengan `cashier_omzetly`: config nav + filter by role). Role yang didukung UI: `superadmin`, `admin`, `support`, `finance`, `viewer`.
4. **Tickets**: filter status/prioritas, assign admin, ubah status, balas customer, dan catatan internal.
5. **Announcements**: buat pengumuman, target audiens, simpan draft/jadwalkan/kirim sekarang, preview, riwayat status.
6. **Audit**: filter log, lihat detail before/after/meta, export CSV dari hasil filter.
7. **Settings**: tab konfigurasi platform, paket, dan feature flags.

## Public flow

- `/` -> redirect ke `/login`.
- `/register` -> redirect ke `/login` (self-register tidak digunakan untuk console admin).
- `/forgot-password` tetap tersedia sebagai halaman publik.

## Konfigurasi

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `BACKEND_API_URL` | `http://localhost:3000/api/v1` | Base URL API backend, tanpa `/` akhir |

## Struktur folder (ringkas)

```text
app/
  (public)/                # login / public flow
  (app)/                   # area admin console (session-guarded)
    home/                  # ringkasan platform
    tickets/               # tiket support
    announcements/         # pengumuman massal
    audit/                 # audit log admin
    settings/              # pengaturan platform/paket/feature flags
    accounts/              # user & tenant
    billing/               # paket & invoice
    roles/                 # izin peran
    modules/[key]/         # modul generik (resource OpenAPI)
  api/                     # auth handlers + proxy backend

components/
  auth/                    # shell/form auth
  layout/                  # app shell, sidebar, nav-config (RBAC)
  settings/                # settings view (platform/plans/feature flags)
  ui/                      # primitive UI

lib/
  api/                     # proxy/helper API
  auth/                    # normalisasi payload auth
  modules/                 # generated resources dari OpenAPI
  session.ts               # session cookie httpOnly
```

## Catatan teknis

- `cacheComponents` aktif. Akses `cookies()` dan `fetch` dinamis berada di dalam `<Suspense>`.
- Token tidak dikirim ke browser JS. Route handler Next.js menyimpan token di cookie `httpOnly`, `sameSite=lax`.
- RBAC UI mengikuti pola `cashier_omzetly` (metadata role di `nav-config` + filtering nav). Otorisasi final tetap wajib ditegakkan di backend.
- Beberapa modul admin (tickets/announcements/audit/settings) sudah UI-ready dan mencoba memanggil endpoint admin backend; bila endpoint belum tersedia, UI menampilkan fallback data demo/local dengan aman.
- Jalankan `npm run typecheck`, `npm run lint`, dan `npm run build` sebelum commit.
