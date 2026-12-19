# Omzetly

Omzetly adalah aplikasi **kasir + manajemen usaha multi-tenant** berbasis web. Satu akun dapat mengelola beberapa tenant/cabang, produk, stok, resep, pembelian, penjualan, langganan, dan laporan. Console admin terpisah dipakai untuk mengelola platform, tenant, paket, tagihan, dukungan, dan ulasan pelanggan.

## Struktur proyek

| Folder | Peran | URL produksi | Port |
| --- | --- | --- | --- |
| `cashier_omzetly` | Aplikasi kasir (Next.js) untuk owner/kasir tenant | `https://omzetly.online` | 3032 |
| `fe_omzetly` | Console admin platform (Next.js) | `https://admin.omzetly.online` | 3031 |
| `service_omzetly` | Backend API (Express + TypeScript + PostgreSQL) | `https://api.omzetly.online` | 4020 |

`www.omzetly.online` di-redirect ke `https://omzetly.online`. Tidak ada vhost `kasir.omzetly.online`.

### Teknologi utama

- **Frontend:** Next.js 16, React 19, Tailwind CSS, Framer Motion, Supabase Auth (email OTP + Google OAuth).
- **Backend:** Express 5, PostgreSQL (`app` schema), JWT, bcrypt, Supabase Storage untuk gambar produk.
- **Fitur utama:** kasir & checkout, produk/varian, stok & lokasi, resep/ingredient, purchase order, supplier, multi-cabang, langganan & pembayaran Midtrans, laporan, tiket bantuan, rating/testimoni (hanya komentar bintang 5 yang tampil di landing), import/export Excel (`.xlsx`) & CSV, pemindai barcode.

## Alur login

Login memakai ** dua langkah **:

1. Email + password divalidasi (kasir memakai Supabase, admin console memakai endpoint backend `/platform/auth/check`).
2. Kode OTP 6 digit dikirim ke email, lalu diverifikasi sebelum sesi aplikasi dibuat.

Redirect OAuth harus persis `/auth/callback` di masing-masing domain; intent disimpan di `sessionStorage`, bukan di URL.

## Akun testing untuk penilaian

Untuk keperluan penilaian/demo, tersedia satu akun khusus:

- **Email:** `omzetlyadmin@gmail.com`
- **Password:** `Omzetly123`
- **Akses:** platform admin (`superadmin`) **dan** owner pada tenant `Omzetly Testing`.

Akun ini adalah **satu-satunya akun** yang boleh melewati verifikasi kode OTP. Pada halaman kode OTP, akan muncul alert:

> Anda menggunakan akun testing admin untuk penilaian. Anda bisa melewati verifikasi kode OTP. Masukkan kode `11` pada kolom di bawah. Kemampuan melewati kode OTP hanya berlaku untuk akun ini.

Masukkan kode `11` (atau `1 1`) sebagai pengganti kode OTP. Akun lain tetap wajib memasukkan kode OTP asli yang dikirim ke email mereka.

> Catatan: akun ini sengaja dibuat untuk keperluan penilaian. Cabut/hapus aksesnya setelah penilaian selesai jika tidak diperlukan lagi.

## Menjalankan secara lokal

```bash
cd service_omzetly && npm install && npm run dev   # API
cd cashier_omzetly && npm install && npm run dev   # kasir
cd fe_omzetly && npm install && npm run dev        # admin console
```

Salin file `.env.example` (jika ada) ke `.env` / `.env.local` lalu isi koneksi database dan kunci Supabase.

## Deploy (VPS)

Aplikasi produksi dijalankan dengan PM2 sebagai `omzetly-be`, `omzetly-kasir`, dan `omzetly-fe`. Setiap `git pull` harus diikuti `npm run build` pada folder yang berubah lalu restart PM2 agar UI yang jalan ikut ter-update. Reverse proxy dan SSL diatur di `/etc/nginx/sites-available/omzetly.online`.
