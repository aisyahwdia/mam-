# MAM! — Personal Culinary Journal & Food Map

Aplikasi jurnal kuliner pribadi berbasis Next.js 15, React 19, TypeScript, Tailwind CSS, Leaflet + Supercluster, Dexie (offline-first), dan Supabase (dengan fallback JSON lokal `.data/mam-db.json`).

## Setup Lokal

1. Install dependencies:
   ```bash
   npm install
   ```
2. (Opsional) Salin `.env.example` menjadi `.env.local` dan isi `AUTH_SECRET`, `NEXT_PUBLIC_SUPABASE_URL`, serta `SUPABASE_SERVICE_ROLE_KEY`.
   - `AUTH_SECRET` **wajib** disetel (minimal 32 karakter) pada environment `production`.
   - Jika memakai Supabase, jalankan skema database di `db/schema.sql`.
3. Jalankan dev server:
   ```bash
   npm run dev
   ```

## Script Tersedia

- `npm run dev` — jalankan Next.js development server
- `npm run build` — build production
- `npm run typecheck` — cek tipe TypeScript (`tsc --noEmit`)
- `npm run test:security` — jalankan uji keamanan otomatis terhadap server lokal (`http://localhost:3000`)

## Catatan Keamanan

- Seluruh endpoint jurnal, peta klaster, wishlist, dan activity logs memerlukan sesi login dan dibatasi per pemilik (`userId`), kecuali role `admin`.
- Upload foto `data:image/svg+xml` ditolak; gunakan raster (`png`/`jpeg`/`webp`/`gif`) atau URL `http(s)` yang valid.
- Tindak lanjut yang perlu koordinasi tim:
  1. Upgrade dependency major (`next@16` dan `zod@4`) untuk menutup advisory `npm audit`.
  2. Migrasi penyimpanan foto base64 dari JSONB ke Supabase Storage.
