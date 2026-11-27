import type {
  InvoiceStatus,
  ReminderTriggerType,
} from "@/types/database";
import { formatDateId, formatRupiah } from "@/lib/utils";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000; // UTC+7 (Asia/Jakarta)

export interface WibDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  isoDate: string; // YYYY-MM-DD in WIB
}

/**
 * Mengambil komponen tanggal & jam dalam zona waktu WIB (UTC+7).
 */
export function getWibDateParts(date: Date = new Date()): WibDateParts {
  const shifted = new Date(date.getTime() + WIB_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();

  const isoDate = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { year, month, day, hour, minute, second, isoDate };
}

/**
 * Aturan Etis Pengiriman WA: hanya diizinkan pukul 08.00 hingga 20.00 WIB.
 */
export function isWithinEthicalWindowWib(date: Date = new Date()): boolean {
  const { hour } = getWibDateParts(date);
  return hour >= 8 && hour < 20;
}

/**
 * Jika di luar pukul 08.00–20.00 WIB, hitung jadwal pengiriman berikutnya pukul 08.00 WIB.
 */
export function getNextEthicalSendTimeWib(date: Date = new Date()): Date {
  if (isWithinEthicalWindowWib(date)) {
    return date;
  }

  const parts = getWibDateParts(date);
  // Target 08:00:00 WIB = 01:00:00 UTC pada hari tersebut (atau hari berikutnya jika >= 20:00 WIB)
  const dayOffset = parts.hour >= 20 ? 1 : 0;
  const targetUtcMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day + dayOffset,
    8 - 7, // 08:00 WIB dalam UTC
    0,
    0,
    0
  );
  return new Date(targetUtcMs);
}

/**
 * Menentukan jenis trigger harian berdasarkan selisih tanggal jatuh tempo dengan tanggal WIB hari ini.
 * - H-3: dueDate - today === 3 hari
 * - H-0: dueDate === today
 * - H+3: today - dueDate === 3 hari (diff === -3)
 */
export function determineDueTrigger(
  dueDateIso: string,
  todayWibIso: string
): Exclude<ReminderTriggerType, "ON_CREATE"> | null {
  const [dy, dm, dd] = dueDateIso.split("-").map(Number);
  const [ty, tm, td] = todayWibIso.split("-").map(Number);
  if (!dy || !dm || !dd || !ty || !tm || !td) return null;

  const dueUtc = Date.UTC(dy, dm - 1, dd);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const diffDays = Math.round((dueUtc - todayUtc) / (24 * 60 * 60 * 1000));

  if (diffDays === 3) return "H_MINUS_3";
  if (diffDays === 0) return "H_ZERO";
  if (diffDays === -3) return "H_PLUS_3";
  return null;
}

/**
 * Kill-Switch: Menghentikan pengingat jika faktur berstatus PENDING_VERIFICATION, PAID, CANCELLED, atau DRAFT.
 */
export function isKillSwitchActive(status: InvoiceStatus): boolean {
  return (
    status === "PENDING_VERIFICATION" ||
    status === "PAID" ||
    status === "CANCELLED" ||
    status === "DRAFT"
  );
}

export interface TemplateVariables {
  nama: string;
  nominal: string | number;
  jatuh_tempo: string;
  link_invoice: string;
  nama_bisnis?: string;
  nomor_invoice?: string;
  judul_tagihan?: string;
}

/**
 * Mengisi variabel dinamis templat pesan WA ({nama}, {nominal}, {jatuh_tempo}, {link_invoice}, dll).
 */
export function renderReminderTemplate(
  template: string,
  vars: TemplateVariables
): string {
  const formattedNominal =
    typeof vars.nominal === "number" ? formatRupiah(vars.nominal) : vars.nominal;
  const formattedDue = /^\d{4}-\d{2}-\d{2}/.test(vars.jatuh_tempo)
    ? formatDateId(vars.jatuh_tempo)
    : vars.jatuh_tempo;

  return template
    .replaceAll("{nama}", vars.nama)
    .replaceAll("{nominal}", formattedNominal)
    .replaceAll("{jatuh_tempo}", formattedDue)
    .replaceAll("{link_invoice}", vars.link_invoice)
    .replaceAll("{nama_bisnis}", vars.nama_bisnis ?? "")
    .replaceAll("{nomor_invoice}", vars.nomor_invoice ?? "")
    .replaceAll("{judul_tagihan}", vars.judul_tagihan ?? "");
}

/**
 * Jeda acak antar pesan (default 5–15 detik) untuk mencegah deteksi spam WhatsApp.
 */
export function getRandomDelayMs(minMs = 5000, maxMs = 15000): number {
  const safeMin = Math.max(0, minMs);
  const safeMax = Math.max(safeMin, maxMs);
  return Math.floor(Math.random() * (safeMax - safeMin + 1)) + safeMin;
}

export const DEFAULT_REMINDER_RULES: Array<{
  trigger_type: ReminderTriggerType;
  label: string;
  message_template: string;
  is_active: boolean;
}> = [
  {
    trigger_type: "ON_CREATE",
    label: "Saat Faktur Dibuat",
    is_active: true,
    message_template:
      "Halo {nama}, kami dari *{nama_bisnis}* mengirimkan tagihan *{judul_tagihan}* ({nomor_invoice}) sebesar *{nominal}* dengan jatuh tempo *{jatuh_tempo}*.\n\nLihat rincian & unggah bukti transfer melalui tautan berikut:\n{link_invoice}\n\nTerima kasih atas kerja samanya.",
  },
  {
    trigger_type: "H_MINUS_3",
    label: "Pengingat H-3 Sebelum Jatuh Tempo",
    is_active: true,
    message_template:
      "Halo {nama}, ini adalah pengingat ramah dari *{nama_bisnis}* bahwa tagihan *{judul_tagihan}* ({nomor_invoice}) sebesar *{nominal}* akan jatuh tempo dalam 3 hari pada *{jatuh_tempo}*.\n\nCek invoice & konfirmasi pembayaran:\n{link_invoice}\n\nTerima kasih.",
  },
  {
    trigger_type: "H_ZERO",
    label: "Pengingat Hari-H Jatuh Tempo",
    is_active: true,
    message_template:
      "Halo {nama}, kami mengingatkan bahwa tagihan *{judul_tagihan}* ({nomor_invoice}) dari *{nama_bisnis}* sebesar *{nominal}* jatuh tempo *hari ini ({jatuh_tempo})*.\n\nSilakan lakukan pembayaran dan unggah bukti transfer melalui tautan berikut:\n{link_invoice}\n\nTerima kasih.",
  },
  {
    trigger_type: "H_PLUS_3",
    label: "Pengingat H+3 Lewat Jatuh Tempo",
    is_active: true,
    message_template:
      "Halo {nama}, tagihan *{judul_tagihan}* ({nomor_invoice}) dari *{nama_bisnis}* sebesar *{nominal}* telah melewati jatuh tempo ({jatuh_tempo}).\n\nMohon kesediaannya untuk segera menyelesaikan pembayaran melalui tautan berikut:\n{link_invoice}\n\nJika sudah membayar, mohon unggah bukti transfer pada tautan di atas agar sistem dapat memverifikasi. Terima kasih.",
  },
];

export const RECEIPT_PAID_TEMPLATE =
  "Terima kasih {nama}! Pembayaran Anda untuk *{judul_tagihan}* ({nomor_invoice}) sebesar *{nominal}* telah *LUNAS* dan diverifikasi oleh *{nama_bisnis}*.\n\nLihat kwitansi digital Anda di:\n{link_invoice}";
