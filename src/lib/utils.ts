import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import crypto from "crypto";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format angka ke mata uang Rupiah (contoh: Rp 1.500.000)
 */
export function formatRupiah(amount: number | string): string {
  const num = typeof amount === "string" ? Number(amount) : amount;
  if (Number.isNaN(num)) return "Rp 0";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

/**
 * Format tanggal YYYY-MM-DD atau ISO ke format Indonesia (contoh: 26 Nov 2026)
 */
export function formatDateId(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

/**
 * Normalisasi nomor WhatsApp Indonesia ke format 628xxxxxxxxx.
 * Mengembalikan null jika format tidak valid.
 */
export function normalizeWhatsappNumber(input: string): string | null {
  const digits = input.replace(/[^0-9]/g, "");
  let normalized = digits;

  if (normalized.startsWith("08")) {
    normalized = "62" + normalized.slice(1);
  } else if (normalized.startsWith("8")) {
    normalized = "62" + normalized;
  }

  if (!/^628[0-9]{7,13}$/.test(normalized)) {
    return null;
  }

  return normalized;
}

/**
 * Menghasilkan token acak aman untuk URL faktur publik (/inv/[token])
 */
export function generatePublicToken(): string {
  return crypto.randomBytes(16).toString("hex");
}

/**
 * Menghasilkan nomor invoice unik berbasis tanggal dan suffix acak
 */
export function generateInvoiceNumber(prefix = "INV"): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `${prefix}-${y}${m}${d}-${rand}`;
}

/**
 * Mem-parse CSV sederhana untuk impor pelanggan: nama,nomor_wa,email,catatan
 */
export function parseCustomersCsv(csvText: string): Array<{
  name: string;
  whatsapp_number: string;
  email?: string;
  notes?: string;
  line: number;
  error?: string;
}> {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const firstLower = lines[0].toLowerCase();
  const hasHeader =
    firstLower.includes("nama") ||
    firstLower.includes("name") ||
    firstLower.includes("whatsapp") ||
    firstLower.includes("wa");

  const startIndex = hasHeader ? 1 : 0;
  const results: Array<{
    name: string;
    whatsapp_number: string;
    email?: string;
    notes?: string;
    line: number;
    error?: string;
  }> = [];

  for (let i = startIndex; i < lines.length; i++) {
    const cols = lines[i].split(/[,;]/).map((c) => c.trim().replace(/^"|"$/g, ""));
    const name = cols[0] ?? "";
    const rawWa = cols[1] ?? "";
    const email = cols[2] || undefined;
    const notes = cols[3] || undefined;

    if (!name) {
      results.push({
        name: "",
        whatsapp_number: rawWa,
        line: i + 1,
        error: "Nama pelanggan kosong",
      });
      continue;
    }

    const normalizedWa = normalizeWhatsappNumber(rawWa);
    if (!normalizedWa) {
      results.push({
        name,
        whatsapp_number: rawWa,
        email,
        notes,
        line: i + 1,
        error: `Nomor WA tidak valid (${rawWa})`,
      });
      continue;
    }

    results.push({
      name,
      whatsapp_number: normalizedWa,
      email,
      notes,
      line: i + 1,
    });
  }

  return results;
}
