# TagihWA — Micro-SaaS Pengingat Tagihan & Pelacakan Faktur Jasa Otomatis via WhatsApp

Aplikasi web SaaS Multi-Tenant berbasis **Next.js (App Router), TypeScript, Tailwind CSS, Supabase (PostgreSQL + Auth + Storage + RLS)**, dan **Node.js Cron Worker** untuk membantu UMKM dan penyedia jasa di Indonesia menagih piutang secara otomatis dan sopan melalui WhatsApp.

## Fitur Utama (Sesuai PRD v1.0)
- **Arsitektur Multi-Tenant + Row Level Security (RLS):** Isolasi data ketat per `tenant_id` di PostgreSQL/Supabase.
- **Koneksi WhatsApp Mandiri per Tenant:** Mendukung mode Sandbox (`mock`) maupun integrasi adapter ke **Fonnte**, **Wablas**, atau **Meta WhatsApp Cloud API**. Token API dienkripsi `AES-256-GCM` di sisi server dan diblokir akses SELECT-nya dari klien browser (`REVOKE SELECT (wa_provider_token)`).
- **Portal Pembayaran Tanpa Login (`/inv/[token]`):** Pelanggan cukup membuka tautan faktur dari WhatsApp, melihat rincian tagihan, rekening transfer/QRIS, dan mengunggah foto bukti transfer langsung. Demo interaktif tersedia di `/inv/demo`.
- **Worker Otomatis & Aturan Anti-Spam:**
  - Jadwal H-3, H-0, H+3 (plus auto-update `UNPAID` → `OVERDUE`).
  - **Jam Etis 08.00–20.00 WIB:** Pengiriman di luar jam tersebut otomatis ditunda ke pukul 08.00 WIB berikutnya.
  - **Jeda Acak 5–15 Detik:** Mencegah pemblokiran nomor WhatsApp.
  - **Idempotensi:** Kombinasi `(invoice_id, trigger_type)` unik di database `reminder_logs`.
  - **Kill-Switch:** Pengingat otomatis berhenti begitu status berubah ke `PENDING_VERIFICATION`, `PAID`, atau `CANCELLED`.
- **Kepatuhan UU PDP No. 27 Tahun 2022:** Konfirmasi dasar hubungan transaksi sah saat input pelanggan & fitur penghapusan data pelanggan permanen.

## Cara Menjalankan di Lokal

1. **Salin Environment Variables**
   ```bash
   cp .env.example .env.local
   ```
   Isi `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, dan `TOKEN_ENCRYPTION_KEY`.

2. **Jalankan Migrasi Database Supabase**
   Buka **SQL Editor** di dashboard Supabase Anda, lalu jalankan isi file:
   `supabase/migrations/001_initial_schema.sql`

3. **Install Dependensi & Jalankan Web App**
   ```bash
   npm install
   npm run dev
   ```
   Buka `http://localhost:3000` (atau `http://localhost:3000/inv/demo` untuk langsung melihat portal faktur publik).

4. **Jalankan Backend Worker Scheduler**
   ```bash
   # Jalankan daemon cron worker
   npm run worker

   # Atau jalankan sekali (cocok untuk testing / external cron)
   npm run worker:once
   ```

5. **Jalankan Unit Test & Verifikasi Build**
   ```bash
   npm test
   npm run typecheck
   npm run build
   ```
