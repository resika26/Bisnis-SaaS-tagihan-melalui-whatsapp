import { formatDateId, formatRupiah } from "@/lib/utils";

export interface ConsolidatedInvoiceEntry {
  invoiceNumber: string;
  title: string;
  subjectName?: string | null;
  amount: number;
  dueDate: string;
  linkInvoice: string;
}

/**
 * Menggabungkan beberapa tagihan milik 1 pembayar (misal 1 Wali Murid dengan beberapa anak di TPA)
 * menjadi 1 pesan WhatsApp yang sopan dan ringkas agar hemat biaya & tidak terasa spam.
 */
export function buildConsolidatedReminderMessage(params: {
  payerName: string;
  businessName: string;
  entries: ConsolidatedInvoiceEntry[];
  isIslamicTone?: boolean;
}): string {
  const total = params.entries.reduce((acc, e) => acc + Number(e.amount), 0);
  const greeting = params.isIslamicTone
    ? `Assalamu'alaikum Bapak/Ibu *${params.payerName}*,`
    : `Halo *${params.payerName}*,`;

  const closing = params.isIslamicTone
    ? "Jika sudah membayar tunai ke pengurus atau transfer, pesan ini dapat diabaikan. Jazakumullahu khairan."
    : "Silakan klik tautan di atas untuk rincian dan unggah bukti transfer. Terima kasih.";

  const lines = params.entries.map((entry, idx) => {
    const subjectSuffix = entry.subjectName ? ` (${entry.subjectName})` : "";
    return `${idx + 1}. *${entry.title}${subjectSuffix}* — ${formatRupiah(entry.amount)} (Jatuh tempo: ${formatDateId(entry.dueDate)})\n   Link: ${entry.linkInvoice}`;
  });

  return [
    `${greeting} berikut rangkuman tagihan dari *${params.businessName}*:`,
    "",
    ...lines,
    "",
    `*Total Keseluruhan: ${formatRupiah(total)}*`,
    "",
    closing,
  ].join("\n");
}
