# Ozy — Asisten AI di Aplikasi Kasir (Omzetly)

Asisten AI (Gemini) membantu pemilik/kasir UMKM: tanya jawab, cek data nyata, dan (dengan konfirmasi) ubah data.

## Perilaku utama

- Tombol **Ozy** mengambang, bisa digeser, panel chat di samping kanan.
- AI **tahu halaman yang sedang dibuka** (`context.page`). UI juga bisa mengirim konteks tambahan (mis. pencarian/filter/item yang terlihat) lewat `sessionStorage` key `omzetly-ai-page-context` (opsional).
- **Baca data (wajib lewat alat, tidak ngarang):**
  - Stok/produk: `get_stok_barang`
  - Penjualan/omzet: `get_data_penjualan`
- **Ubah data (wajib konfirmasi):** sebelum mengubah, AI menjelaskan perubahan (lama → baru) lalu minta balas **`YA`**. Tanpa `YA`, tidak ada perubahan.
  - Stok produk: `update_stok_barang` (set/tambah/kurangi)
  - Data produk: `update_produk` (nama, SKU, harga jual/beli, aktif/nonaktif, lacak stok)
  - Status penjualan: `update_status_penjualan` (mengikuti aturan transisi backend)

## Konfigurasi server

`cashier_omzetly/.env.local`:

```
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-3.1-flash-lite
```

API key hanya di server (`/api/ai/chat`). Ada fallback model jika utama gagal.

## Endpoint

`POST /api/ai/chat`

Body (contoh):
```json
{
  "messages": [{ "role": "user", "content": "Stok kopi susu sisa berapa?" }],
  "context": {
    "page": "/stock",
    "search": "kopi",
    "filter": "stok menipis"
  }
}
```

Respons sukses:
```json
{ "data": { "reply": "...", "meta": { "mutated": true } } }
```

Perlu sesi login kasir (cookie `omzetly_session`).

## File terkait

- `components/ai/ai-assistant.tsx` — UI chat + kirim konteks halaman
- `app/api/ai/chat/route.ts` — logika alat (tools), prompt, panggilan Gemini
- `components/layout/app-shell-frame.tsx` — Ozy dipasang global
