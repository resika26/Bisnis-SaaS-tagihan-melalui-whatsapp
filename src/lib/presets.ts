import type {
  BillingCycle,
  BusinessPreset,
  CustomFieldDef,
  ReminderTriggerType,
  Tenant,
  UiTerms,
} from "@/types/database";
import { DEFAULT_REMINDER_RULES } from "@/lib/reminders/engine";

export const DEFAULT_UI_TERMS: UiTerms = {
  payer_label: "Pelanggan",
  subject_label: "Layanan / Unit",
  bill_label: "Tagihan",
  due_label: "Jatuh Tempo",
  cash_label: "Tandai Lunas (Tunai)",
};

/**
 * Fallback preset lokal (cerminan tabel business_presets di Supabase)
 * agar aplikasi tetap bisa merender daftar preset sebelum koneksi DB atau saat testing.
 */
export const FALLBACK_PRESETS: BusinessPreset[] = [
  {
    id: "tpa",
    name: "TPA / Madrasah / Sekolah",
    description:
      "Iuran mingguan atau bulanan wali murid dengan dukungan banyak anak per wali dan opsi bayar tunai.",
    ui_terms: {
      payer_label: "Wali Murid",
      subject_label: "Santri / Murid",
      bill_label: "Iuran TPA",
      due_label: "Batas Pembayaran",
      cash_label: "Tandai Lunas (Tunai ke Pengurus)",
    },
    default_billing_cycle: "monthly",
    default_active_triggers: ["ON_CREATE", "H_ZERO", "H_PLUS_3"],
    default_templates: {
      ON_CREATE:
        "Assalamu'alaikum Bapak/Ibu {nama}, kami dari pengurus *{nama_bisnis}* menginformasikan rincian {judul_tagihan} ({nomor_invoice}) sebesar *{nominal}* dengan batas waktu *{jatuh_tempo}*.\n\nDetail tagihan & konfirmasi transfer:\n{link_invoice}\n\nJika sudah membayar tunai ke pengurus, pesan ini dapat diabaikan. Jazakumullahu khairan.",
      H_ZERO:
        "Assalamu'alaikum Bapak/Ibu {nama}, mengingatkan dengan hormat bahwa *{judul_tagihan}* ({nomor_invoice}) untuk *{nama_bisnis}* sebesar *{nominal}* jatuh tempo hari ini (*{jatuh_tempo}*).\n\nBila berkenan transfer atau mengunggah bukti bayar, silakan melalui:\n{link_invoice}\n\nAtau dapat dibayarkan tunai langsung kepada pengurus. Terima kasih.",
      H_PLUS_3:
        "Assalamu'alaikum Bapak/Ibu {nama}, kami izin mengingatkan kembali perihal *{judul_tagihan}* ({nomor_invoice}) dari *{nama_bisnis}* sebesar *{nominal}* yang melewati batas waktu *{jatuh_tempo}*.\n\nJika Bapak/Ibu sudah menitipkan pembayaran tunai atau transfer, mohon konfirmasi melalui:\n{link_invoice}\n\nSemoga Allah melancarkan rezeki Bapak/Ibu sekeluarga.",
    },
    custom_field_schema: [
      { key: "kelas", label: "Kelas / Jilid Iqro", placeholder: "Iqro 4" },
      { key: "jadwal", label: "Jadwal Masuk", placeholder: "Sore 16.00 WIB" },
    ],
    sort_order: 1,
  },
  {
    id: "kos",
    name: "Kos-Kosan & Kontrakan",
    description:
      "Sewa kamar bulanan dengan pengingat H-3, hari-H, dan unggah bukti transfer penyewa.",
    ui_terms: {
      payer_label: "Penyewa",
      subject_label: "Kamar / Unit",
      bill_label: "Sewa Bulanan",
      due_label: "Tanggal Jatuh Tempo",
      cash_label: "Tandai Lunas (Tunai)",
    },
    default_billing_cycle: "monthly",
    default_active_triggers: ["ON_CREATE", "H_MINUS_3", "H_ZERO", "H_PLUS_3"],
    default_templates: {},
    custom_field_schema: [
      { key: "nomor_kamar", label: "Nomor Kamar", placeholder: "Kamar 04" },
      { key: "fasilitas", label: "Tipe Kamar", placeholder: "AC + KM Dalam" },
    ],
    sort_order: 2,
  },
  {
    id: "rtrwnet",
    name: "Penyedia Internet (RT/RW Net)",
    description:
      "Iuran bulanan pelanggan WiFi rumahan dengan penagihan rutin otomatis.",
    ui_terms: {
      payer_label: "Pelanggan WiFi",
      subject_label: "Paket / ID Pelanggan",
      bill_label: "Iuran Internet",
      due_label: "Jatuh Tempo",
      cash_label: "Tandai Lunas (Tunai)",
    },
    default_billing_cycle: "monthly",
    default_active_triggers: ["ON_CREATE", "H_MINUS_3", "H_ZERO", "H_PLUS_3"],
    default_templates: {},
    custom_field_schema: [
      { key: "paket_mbps", label: "Paket Kecepatan", placeholder: "20 Mbps" },
    ],
    sort_order: 3,
  },
  {
    id: "wedding",
    name: "Vendor Wedding & Acara",
    description:
      "Pembayaran booking fee, termin, dan pelunasan berdasarkan tanggal acara.",
    ui_terms: {
      payer_label: "Klien / Pengantin",
      subject_label: "Acara / Paket",
      bill_label: "Termin Pembayaran",
      due_label: "Batas Pelunasan",
      cash_label: "Tandai Lunas (Tunai)",
    },
    default_billing_cycle: "once",
    default_active_triggers: ["ON_CREATE", "H_MINUS_3", "H_ZERO", "H_PLUS_3"],
    default_templates: {},
    custom_field_schema: [
      { key: "tanggal_acara", label: "Tanggal Acara", placeholder: "20 Des 2026" },
    ],
    sort_order: 4,
  },
  {
    id: "agency",
    name: "Agensi, Konsultan & Kursus",
    description:
      "Faktur proyek, retainer bulanan, SPP bimbel, atau iuran keanggotaan gym.",
    ui_terms: {
      payer_label: "Klien / Anggota",
      subject_label: "Proyek / Program",
      bill_label: "Faktur Jasa",
      due_label: "Jatuh Tempo",
      cash_label: "Tandai Lunas (Tunai)",
    },
    default_billing_cycle: "monthly",
    default_active_triggers: ["ON_CREATE", "H_MINUS_3", "H_ZERO", "H_PLUS_3"],
    default_templates: {},
    custom_field_schema: [
      { key: "program", label: "Program / Layanan", placeholder: "Retainer" },
    ],
    sort_order: 5,
  },
  {
    id: "general",
    name: "Usaha Jasa Umum (Custom)",
    description:
      "Pengaturan fleksibel untuk jenis usaha apa pun yang bisa dikustomisasi sendiri.",
    ui_terms: DEFAULT_UI_TERMS,
    default_billing_cycle: "once",
    default_active_triggers: ["ON_CREATE", "H_MINUS_3", "H_ZERO", "H_PLUS_3"],
    default_templates: {},
    custom_field_schema: [],
    sort_order: 6,
  },
];

export function resolveTenantTerms(tenant?: Partial<Tenant> | null): UiTerms {
  const preset =
    FALLBACK_PRESETS.find((p) => p.id === tenant?.business_type) ||
    FALLBACK_PRESETS[FALLBACK_PRESETS.length - 1];
  return {
    ...DEFAULT_UI_TERMS,
    ...preset.ui_terms,
    ...(tenant?.ui_terms || {}),
  };
}

export function resolveTenantCustomFields(
  tenant?: Partial<Tenant> | null
): CustomFieldDef[] {
  if (tenant?.custom_field_schema && tenant.custom_field_schema.length > 0) {
    return tenant.custom_field_schema;
  }
  const preset = FALLBACK_PRESETS.find((p) => p.id === tenant?.business_type);
  return preset?.custom_field_schema || [];
}

export function buildInitialRulesFromPreset(
  preset: BusinessPreset
): Array<{
  trigger_type: ReminderTriggerType;
  message_template: string;
  is_active: boolean;
}> {
  return DEFAULT_REMINDER_RULES.map((def) => {
    const customTemplate = preset.default_templates?.[def.trigger_type];
    const isActive = preset.default_active_triggers.includes(def.trigger_type);
    return {
      trigger_type: def.trigger_type,
      message_template: customTemplate || def.message_template,
      is_active: isActive,
    };
  });
}

/**
 * Menghitung tanggal jatuh tempo siklus berikutnya (mingguan atau bulanan)
 */
export function advanceDueDate(
  currentDueDateIso: string,
  cycle: BillingCycle
): string {
  const [y, m, d] = currentDueDateIso.split("-").map(Number);
  if (!y || !m || !d) return currentDueDateIso;

  const date = new Date(Date.UTC(y, m - 1, d));
  if (cycle === "weekly") {
    date.setUTCDate(date.getUTCDate() + 7);
  } else if (cycle === "monthly") {
    const targetMonth = date.getUTCMonth() + 1;
    date.setUTCMonth(targetMonth);
    // Cegah overflow tanggal 31 ke bulan yang punya 30/28 hari
    if (date.getUTCMonth() !== targetMonth % 12) {
      date.setUTCDate(0);
    }
  }
  return date.toISOString().slice(0, 10);
}
