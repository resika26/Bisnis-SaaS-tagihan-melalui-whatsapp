-- =============================================================================
-- TagihWA Micro-SaaS Multi-Tenant Schema, Presets, Subjects, Recurring & RLS
-- Catatan: Menyertakan GRANT eksplisit karena "Grant API access automatically"
-- dinonaktifkan pada proyek Supabase baru demi keamanan.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================================
-- 1. ENUM TYPES
-- =============================================================================
DO $$ BEGIN
  CREATE TYPE wa_connection_status AS ENUM ('connected', 'disconnected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE subscription_plan_type AS ENUM ('free', 'business', 'pro');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE invoice_status_type AS ENUM (
    'DRAFT',
    'UNPAID',
    'PENDING_VERIFICATION',
    'PAID',
    'OVERDUE',
    'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE reminder_trigger_type AS ENUM (
    'ON_CREATE',
    'H_MINUS_3',
    'H_ZERO',
    'H_PLUS_3'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE reminder_delivery_status AS ENUM (
    'QUEUED',
    'SENT',
    'FAILED',
    'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE billing_cycle_type AS ENUM ('once', 'weekly', 'monthly');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_method_type AS ENUM ('transfer', 'qris', 'cash');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =============================================================================
-- 2. TABLES
-- =============================================================================

-- 2.0 Business Presets (Satu mesin inti, banyak jenis usaha via data preset)
CREATE TABLE IF NOT EXISTS public.business_presets (
  id TEXT PRIMARY KEY, -- contoh: 'tpa', 'kos', 'rtrwnet', 'wedding', 'agency', 'general'
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  ui_terms JSONB NOT NULL DEFAULT '{}'::jsonb,
  default_billing_cycle billing_cycle_type NOT NULL DEFAULT 'monthly',
  default_active_triggers reminder_trigger_type[] NOT NULL DEFAULT ARRAY['ON_CREATE','H_MINUS_3','H_ZERO','H_PLUS_3']::reminder_trigger_type[],
  default_templates JSONB NOT NULL DEFAULT '{}'::jsonb,
  custom_field_schema JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 10,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2.1 Tenants (Workspace Pemilik Bisnis — istilah & aturan bisa diubah di Pengaturan)
CREATE TABLE IF NOT EXISTS public.tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  business_type TEXT NOT NULL DEFAULT 'general' REFERENCES public.business_presets(id),
  business_category TEXT DEFAULT 'Lainnya',
  ui_terms JSONB NOT NULL DEFAULT '{}'::jsonb,
  custom_field_schema JSONB NOT NULL DEFAULT '[]'::jsonb,
  default_billing_cycle billing_cycle_type NOT NULL DEFAULT 'monthly',
  logo_url TEXT,
  bank_info JSONB NOT NULL DEFAULT '{}'::jsonb,
  wa_provider_type TEXT NOT NULL DEFAULT 'mock',
  wa_provider_token TEXT, -- Terenkripsi AES-256-GCM oleh server, tidak pernah diekspos ke klien
  wa_phone_number TEXT,
  wa_status wa_connection_status NOT NULL DEFAULT 'disconnected',
  subscription_plan subscription_plan_type NOT NULL DEFAULT 'free',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tenants_owner_unique UNIQUE (owner_id)
);

-- 2.2 Customers (Pembayar / Wali Murid / Penyewa / Klien — + custom_fields JSONB)
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL,
  email TEXT,
  notes TEXT,
  custom_fields JSONB NOT NULL DEFAULT '{}'::jsonb,
  lawful_basis_confirmed BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT customers_wa_format_check CHECK (whatsapp_number ~ '^628[0-9]{7,13}$')
);

CREATE INDEX IF NOT EXISTS idx_customers_tenant_id ON public.customers(tenant_id);
CREATE INDEX IF NOT EXISTS idx_customers_wa ON public.customers(tenant_id, whatsapp_number);

-- 2.3 Subjects (Subjek yang ditagihkan di bawah 1 Pembayar: misal 1 Wali punya beberapa Murid, atau Kamar Kos)
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  custom_fields JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subjects_tenant_customer ON public.subjects(tenant_id, customer_id);

-- 2.4 Recurring Schedules (Jadwal Tagihan Berulang Mingguan / Bulanan di MVP)
CREATE TABLE IF NOT EXISTS public.recurring_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_amount NUMERIC(15, 2) NOT NULL CHECK (total_amount >= 0),
  cycle billing_cycle_type NOT NULL DEFAULT 'monthly',
  next_due_date DATE NOT NULL,
  auto_send_wa BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_generated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_recurring_active_due ON public.recurring_schedules(tenant_id, is_active, next_due_date);

-- 2.5 Invoices (Faktur / Tagihan — mendukung subjek & pembayaran tunai)
CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  recurring_schedule_id UUID REFERENCES public.recurring_schedules(id) ON DELETE SET NULL,
  invoice_number TEXT NOT NULL,
  public_token TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_amount NUMERIC(15, 2) NOT NULL CHECK (total_amount >= 0),
  due_date DATE NOT NULL,
  status invoice_status_type NOT NULL DEFAULT 'UNPAID',
  payment_method payment_method_type,
  proof_image_url TEXT,
  proof_notes TEXT,
  proof_uploaded_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT invoices_tenant_number_unique UNIQUE (tenant_id, invoice_number)
);

CREATE INDEX IF NOT EXISTS idx_invoices_tenant_status ON public.invoices(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_invoices_due_date ON public.invoices(due_date) WHERE status IN ('UNPAID', 'OVERDUE');
CREATE INDEX IF NOT EXISTS idx_invoices_public_token ON public.invoices(public_token);
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON public.invoices(tenant_id, customer_id);

-- 2.6 Reminder Rules (Aturan & Templat Pesan WA per Tenant)
CREATE TABLE IF NOT EXISTS public.reminder_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  trigger_type reminder_trigger_type NOT NULL,
  message_template TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT reminder_rules_tenant_trigger_unique UNIQUE (tenant_id, trigger_type)
);

CREATE INDEX IF NOT EXISTS idx_reminder_rules_tenant ON public.reminder_rules(tenant_id);

-- 2.7 Reminder Logs (Idempotensi & Audit Pengiriman)
CREATE TABLE IF NOT EXISTS public.reminder_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  trigger_type TEXT NOT NULL,
  scheduled_for TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  delivery_status reminder_delivery_status NOT NULL DEFAULT 'QUEUED',
  provider_response JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT reminder_logs_idempotency_unique UNIQUE (invoice_id, trigger_type)
);

CREATE INDEX IF NOT EXISTS idx_reminder_logs_tenant ON public.reminder_logs(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reminder_logs_queued ON public.reminder_logs(delivery_status, scheduled_for) WHERE delivery_status = 'QUEUED';

-- =============================================================================
-- 3. SEED PRESETS (TPA/Sekolah, Kos, RT/RW Net, Wedding/Event, Agensi, Umum)
-- =============================================================================
INSERT INTO public.business_presets (
  id, name, description, ui_terms, default_billing_cycle, default_active_triggers, default_templates, custom_field_schema, sort_order
) VALUES
(
  'tpa',
  'TPA / Madrasah / Sekolah',
  'Iuran mingguan atau bulanan wali murid dengan dukungan banyak anak per wali dan opsi bayar tunai.',
  '{
    "payer_label": "Wali Murid",
    "subject_label": "Santri / Murid",
    "bill_label": "Iuran TPA",
    "due_label": "Batas Pembayaran",
    "cash_label": "Tandai Lunas (Tunai ke Pengurus)"
  }'::jsonb,
  'monthly',
  ARRAY['ON_CREATE','H_ZERO','H_PLUS_3']::reminder_trigger_type[],
  '{
    "ON_CREATE": "Assalamu''alaikum Bapak/Ibu {nama}, kami dari pengurus *{nama_bisnis}* menginformasikan rincian {judul_tagihan} ({nomor_invoice}) sebesar *{nominal}* dengan batas waktu *{jatuh_tempo}*.\n\nDetail tagihan & konfirmasi transfer:\n{link_invoice}\n\nJika sudah membayar tunai ke pengurus, pesan ini dapat diabaikan. Jazakumullahu khairan.",
    "H_MINUS_3": "Assalamu''alaikum Bapak/Ibu {nama}, pengingat lembut dari *{nama_bisnis}* bahwa *{judul_tagihan}* sebesar *{nominal}* akan jatuh tempo pada *{jatuh_tempo}*.\n\nTautan konfirmasi:\n{link_invoice}\n\nJazakumullahu khairan.",
    "H_ZERO": "Assalamu''alaikum Bapak/Ibu {nama}, mengingatkan dengan hormat bahwa *{judul_tagihan}* ({nomor_invoice}) untuk *{nama_bisnis}* sebesar *{nominal}* jatuh tempo hari ini (*{jatuh_tempo}*).\n\nBila berkenan transfer atau mengunggah bukti bayar, silakan melalui tautan berikut:\n{link_invoice}\n\nAtau dapat dibayarkan tunai langsung kepada pengurus. Terima kasih.",
    "H_PLUS_3": "Assalamu''alaikum Bapak/Ibu {nama}, kami izin mengingatkan kembali perihal *{judul_tagihan}* ({nomor_invoice}) dari *{nama_bisnis}* sebesar *{nominal}* yang melewati batas waktu *{jatuh_tempo}*.\n\nJika Bapak/Ibu sudah menitipkan pembayaran tunai atau transfer, mohon konfirmasi melalui:\n{link_invoice}\n\nSemoga Allah melancarkan rezeki Bapak/Ibu sekeluarga."
  }'::jsonb,
  '[
    {"key": "kelas", "label": "Kelas / Jilid Iqro", "placeholder": "Iqro 4 / Al-Quran"},
    {"key": "jadwal", "label": "Jadwal Masuk", "placeholder": "Sore 16.00 WIB"}
  ]'::jsonb,
  1
),
(
  'kos',
  'Kos-Kosan & Kontrakan',
  'Sewa kamar bulanan dengan pengingat H-3, hari-H, dan unggah bukti transfer penyewa tanpa login.',
  '{
    "payer_label": "Penyewa",
    "subject_label": "Kamar / Unit",
    "bill_label": "Sewa Bulanan",
    "due_label": "Tanggal Jatuh Tempo",
    "cash_label": "Tandai Lunas (Tunai)"
  }'::jsonb,
  'monthly',
  ARRAY['ON_CREATE','H_MINUS_3','H_ZERO','H_PLUS_3']::reminder_trigger_type[],
  '{
    "ON_CREATE": "Halo Kak {nama}, kami dari *{nama_bisnis}* mengirimkan tagihan *{judul_tagihan}* ({nomor_invoice}) sebesar *{nominal}* dengan jatuh tempo *{jatuh_tempo}*.\n\nLihat rincian & unggah bukti transfer:\n{link_invoice}\n\nTerima kasih.",
    "H_MINUS_3": "Halo Kak {nama}, pengingat ramah dari *{nama_bisnis}* bahwa tagihan *{judul_tagihan}* sebesar *{nominal}* jatuh tempo dalam 3 hari (*{jatuh_tempo}*).\n\nLink pembayaran:\n{link_invoice}",
    "H_ZERO": "Halo Kak {nama}, tagihan *{judul_tagihan}* ({nomor_invoice}) dari *{nama_bisnis}* sebesar *{nominal}* jatuh tempo *hari ini ({jatuh_tempo})*.\n\nSilakan transfer & unggah bukti di:\n{link_invoice}",
    "H_PLUS_3": "Halo Kak {nama}, tagihan *{judul_tagihan}* ({nomor_invoice}) dari *{nama_bisnis}* sebesar *{nominal}* telah lewat jatuh tempo ({jatuh_tempo}). Mohon konfirmasi pembayaran melalui:\n{link_invoice}"
  }'::jsonb,
  '[
    {"key": "nomor_kamar", "label": "Nomor Kamar", "placeholder": "Kamar 04"},
    {"key": "fasilitas", "label": "Tipe / Fasilitas", "placeholder": "AC + KM Dalam"}
  ]'::jsonb,
  2
),
(
  'rtrwnet',
  'Penyedia Internet (RT/RW Net)',
  'Iuran bulanan pelanggan WiFi rumahan dengan penagihan rutin otomatis setiap bulan.',
  '{
    "payer_label": "Pelanggan WiFi",
    "subject_label": "Paket / ID Pelanggan",
    "bill_label": "Iuran Internet",
    "due_label": "Jatuh Tempo",
    "cash_label": "Tandai Lunas (Tunai)"
  }'::jsonb,
  'monthly',
  ARRAY['ON_CREATE','H_MINUS_3','H_ZERO','H_PLUS_3']::reminder_trigger_type[],
  '{}'::jsonb,
  '[
    {"key": "paket_mbps", "label": "Paket Kecepatan", "placeholder": "20 Mbps"},
    {"key": "alamat_pasang", "label": "Alamat Pemasangan", "placeholder": "Blok B No. 12"}
  ]'::jsonb,
  3
),
(
  'wedding',
  'Vendor Wedding & Acara (EO/MUA/Foto)',
  'Pembayaran booking fee, termin, dan pelunasan berdasarkan jadwal acara.',
  '{
    "payer_label": "Klien / Pengantin",
    "subject_label": "Acara / Paket",
    "bill_label": "Termin Pembayaran",
    "due_label": "Batas Pelunasan",
    "cash_label": "Tandai Lunas (Tunai)"
  }'::jsonb,
  'once',
  ARRAY['ON_CREATE','H_MINUS_3','H_ZERO','H_PLUS_3']::reminder_trigger_type[],
  '{}'::jsonb,
  '[
    {"key": "tanggal_acara", "label": "Tanggal Acara", "placeholder": "20 Desember 2026"},
    {"key": "lokasi_acara", "label": "Lokasi / Gedung", "placeholder": "Gedung Serbaguna"}
  ]'::jsonb,
  4
),
(
  'agency',
  'Agensi Digital, Konsultan & Kursus',
  'Tagihan proyek, retainer bulanan, SPP bimbel, atau iuran keanggotaan gym.',
  '{
    "payer_label": "Klien / Anggota",
    "subject_label": "Proyek / Program",
    "bill_label": "Faktur Jasa",
    "due_label": "Jatuh Tempo",
    "cash_label": "Tandai Lunas (Tunai)"
  }'::jsonb,
  'monthly',
  ARRAY['ON_CREATE','H_MINUS_3','H_ZERO','H_PLUS_3']::reminder_trigger_type[],
  '{}'::jsonb,
  '[
    {"key": "program", "label": "Program / Layanan", "placeholder": "Maintenance Web"}
  ]'::jsonb,
  5
),
(
  'general',
  'Usaha Jasa Umum (Custom)',
  'Templat fleksibel untuk berbagai usaha jasa dengan istilah yang dapat disesuaikan sendiri.',
  '{
    "payer_label": "Pelanggan",
    "subject_label": "Layanan / Unit",
    "bill_label": "Tagihan",
    "due_label": "Jatuh Tempo",
    "cash_label": "Tandai Lunas (Tunai)"
  }'::jsonb,
  'once',
  ARRAY['ON_CREATE','H_MINUS_3','H_ZERO','H_PLUS_3']::reminder_trigger_type[],
  '{}'::jsonb,
  '[]'::jsonb,
  6
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  ui_terms = EXCLUDED.ui_terms,
  default_billing_cycle = EXCLUDED.default_billing_cycle,
  default_active_triggers = EXCLUDED.default_active_triggers,
  default_templates = EXCLUDED.default_templates,
  custom_field_schema = EXCLUDED.custom_field_schema,
  sort_order = EXCLUDED.sort_order;

-- =============================================================================
-- 4. UPDATED_AT TRIGGERS & HELPER FUNCTIONS
-- =============================================================================

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_tenants_updated_at ON public.tenants;
CREATE TRIGGER trg_tenants_updated_at
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_customers_updated_at ON public.customers;
CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_subjects_updated_at ON public.subjects;
CREATE TRIGGER trg_subjects_updated_at
  BEFORE UPDATE ON public.subjects
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_recurring_updated_at ON public.recurring_schedules;
CREATE TRIGGER trg_recurring_updated_at
  BEFORE UPDATE ON public.recurring_schedules
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_invoices_updated_at ON public.invoices;
CREATE TRIGGER trg_invoices_updated_at
  BEFORE UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_reminder_rules_updated_at ON public.reminder_rules;
CREATE TRIGGER trg_reminder_rules_updated_at
  BEFORE UPDATE ON public.reminder_rules
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Helper kepemilikan tenant
CREATE OR REPLACE FUNCTION public.is_tenant_owner(p_tenant_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.tenants t
    WHERE t.id = p_tenant_id AND t.owner_id = auth.uid()
  );
$$;

-- Kill-Switch otomatis saat status faktur berubah ke PENDING_VERIFICATION / PAID / CANCELLED
CREATE OR REPLACE FUNCTION public.cancel_queued_reminders_on_status_change()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status IN ('PENDING_VERIFICATION', 'PAID', 'CANCELLED')
     AND OLD.status IS DISTINCT FROM NEW.status THEN
    UPDATE public.reminder_logs
    SET delivery_status = 'CANCELLED',
        provider_response = jsonb_build_object('reason', 'kill_switch_status_' || NEW.status)
    WHERE invoice_id = NEW.id
      AND delivery_status = 'QUEUED';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_invoice_kill_switch ON public.invoices;
CREATE TRIGGER trg_invoice_kill_switch
  AFTER UPDATE OF status ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.cancel_queued_reminders_on_status_change();

-- =============================================================================
-- 5. ROW LEVEL SECURITY (RLS) & EXPLICIT GRANTS
-- =============================================================================

ALTER TABLE public.business_presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminder_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminder_logs ENABLE ROW LEVEL SECURITY;

-- Grant eksplisit (penting saat "Grant API access automatically" dimatikan di Supabase)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT ON public.business_presets TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.tenants TO authenticated;
REVOKE SELECT (wa_provider_token) ON public.tenants FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.customers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subjects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recurring_schedules TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoices TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reminder_rules TO authenticated;
GRANT SELECT, INSERT ON public.reminder_logs TO authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Policies
DROP POLICY IF EXISTS "presets_public_read" ON public.business_presets;
CREATE POLICY "presets_public_read" ON public.business_presets
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "tenants_select_own" ON public.tenants;
CREATE POLICY "tenants_select_own" ON public.tenants
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "tenants_insert_own" ON public.tenants;
CREATE POLICY "tenants_insert_own" ON public.tenants
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "tenants_update_own" ON public.tenants;
CREATE POLICY "tenants_update_own" ON public.tenants
  FOR UPDATE TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "customers_all_own" ON public.customers;
CREATE POLICY "customers_all_own" ON public.customers
  FOR ALL TO authenticated
  USING (public.is_tenant_owner(tenant_id))
  WITH CHECK (public.is_tenant_owner(tenant_id));

DROP POLICY IF EXISTS "subjects_all_own" ON public.subjects;
CREATE POLICY "subjects_all_own" ON public.subjects
  FOR ALL TO authenticated
  USING (public.is_tenant_owner(tenant_id))
  WITH CHECK (public.is_tenant_owner(tenant_id));

DROP POLICY IF EXISTS "recurring_all_own" ON public.recurring_schedules;
CREATE POLICY "recurring_all_own" ON public.recurring_schedules
  FOR ALL TO authenticated
  USING (public.is_tenant_owner(tenant_id))
  WITH CHECK (public.is_tenant_owner(tenant_id));

DROP POLICY IF EXISTS "invoices_all_own" ON public.invoices;
CREATE POLICY "invoices_all_own" ON public.invoices
  FOR ALL TO authenticated
  USING (public.is_tenant_owner(tenant_id))
  WITH CHECK (public.is_tenant_owner(tenant_id));

DROP POLICY IF EXISTS "reminder_rules_all_own" ON public.reminder_rules;
CREATE POLICY "reminder_rules_all_own" ON public.reminder_rules
  FOR ALL TO authenticated
  USING (public.is_tenant_owner(tenant_id))
  WITH CHECK (public.is_tenant_owner(tenant_id));

DROP POLICY IF EXISTS "reminder_logs_select_own" ON public.reminder_logs;
CREATE POLICY "reminder_logs_select_own" ON public.reminder_logs
  FOR SELECT TO authenticated
  USING (public.is_tenant_owner(tenant_id));

DROP POLICY IF EXISTS "reminder_logs_insert_own" ON public.reminder_logs;
CREATE POLICY "reminder_logs_insert_own" ON public.reminder_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.is_tenant_owner(tenant_id));

-- =============================================================================
-- 6. SUPABASE STORAGE BUCKETS & POLICIES
-- =============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('tenant-assets', 'tenant-assets', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('payment-proofs', 'payment-proofs', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "tenant_assets_public_read" ON storage.objects;
CREATE POLICY "tenant_assets_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'tenant-assets');

DROP POLICY IF EXISTS "tenant_assets_owner_write" ON storage.objects;
CREATE POLICY "tenant_assets_owner_write" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'tenant-assets'
    AND public.is_tenant_owner((storage.foldername(name))[1]::uuid)
  );

DROP POLICY IF EXISTS "tenant_assets_owner_update" ON storage.objects;
CREATE POLICY "tenant_assets_owner_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'tenant-assets'
    AND public.is_tenant_owner((storage.foldername(name))[1]::uuid)
  );

DROP POLICY IF EXISTS "payment_proofs_owner_read" ON storage.objects;
CREATE POLICY "payment_proofs_owner_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'payment-proofs'
    AND public.is_tenant_owner((storage.foldername(name))[1]::uuid)
  );
