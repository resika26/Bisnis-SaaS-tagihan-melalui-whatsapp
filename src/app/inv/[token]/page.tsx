"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Loader2,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDateId, formatRupiah } from "@/lib/utils";
import type { BankInfo, InvoiceItem, InvoiceStatus } from "@/types/database";

interface PublicInvoicePayload {
  invoice: {
    id: string;
    invoice_number: string;
    public_token: string;
    title: string;
    items: InvoiceItem[];
    total_amount: number;
    due_date: string;
    status: InvoiceStatus;
    proof_notes: string | null;
    proof_uploaded_at: string | null;
    paid_at: string | null;
    created_at: string;
  };
  customerName: string;
  business: {
    business_name: string;
    business_category: string | null;
    logo_url: string | null;
    bank_info: BankInfo;
  };
  proofSignedUrl: string | null;
}

export default function PublicInvoicePage() {
  const params = useParams<{ token: string }>();
  const token = params?.token || "";

  const [data, setData] = useState<PublicInvoicePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function fetchInvoice() {
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/public/invoices/${encodeURIComponent(token)}`);
    const json = await res.json().catch(() => null);
    if (!res.ok || !json) {
      setError(json?.error || "Faktur tidak ditemukan");
      setLoading(false);
      return;
    }
    setData(json as PublicInvoicePayload);
    setLoading(false);
  }

  useEffect(() => {
    if (token) fetchInvoice();
  }, [token]);

  async function handleUploadProof(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;

    setUploading(true);
    setUploadFeedback(null);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("notes", notes);

    const res = await fetch(
      `/api/public/invoices/${encodeURIComponent(token)}/proof`,
      {
        method: "POST",
        body: formData,
      }
    );

    const json = await res.json().catch(() => ({}));
    setUploading(false);

    if (!res.ok) {
      setUploadFeedback(json.error || "Gagal mengunggah bukti pembayaran");
      return;
    }

    setUploadFeedback(json.message || "Bukti pembayaran berhasil dikirim!");
    if (token === "demo" && data) {
      setData({
        ...data,
        invoice: {
          ...data.invoice,
          status: "PENDING_VERIFICATION",
          proof_uploaded_at: new Date().toISOString(),
        },
      });
    } else {
      await fetchInvoice();
    }
  }

  function handleCopyRekening(rekening?: string) {
    if (!rekening) return;
    navigator.clipboard.writeText(rekening);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-3 text-lg font-bold text-slate-900">
            Faktur Tidak Tersedia
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            {error || "Tautan faktur tidak valid."}
          </p>
          <Link
            href="/"
            className="mt-5 inline-block rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  const { invoice, customerName, business } = data;
  const canUpload =
    invoice.status === "UNPAID" ||
    invoice.status === "OVERDUE" ||
    invoice.status === "PENDING_VERIFICATION";

  return (
    <div className="min-h-screen bg-slate-100 px-3 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-2xl space-y-5">
        {token === "demo" && (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
            <span>
              <strong>Mode Demo Portal Pelanggan:</strong> Anda dapat mencoba
              mengunggah file bukti bayar secara interaktif.
            </span>
            <Link href="/" className="font-bold underline">
              Kembali
            </Link>
          </div>
        )}

        {/* Kartu Faktur Utama */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 bg-slate-900 px-6 py-5 text-white">
            <div className="flex items-center gap-3">
              {business.logo_url ? (
                <img
                  src={business.logo_url}
                  alt={business.business_name}
                  className="h-11 w-11 rounded-xl bg-white object-cover p-0.5"
                />
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-base font-bold text-white">
                  {business.business_name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <h1 className="text-base font-bold sm:text-lg">
                  {business.business_name}
                </h1>
                <p className="text-xs text-slate-300">
                  {invoice.invoice_number}
                </p>
              </div>
            </div>
            <StatusBadge status={invoice.status} />
          </div>

          <div className="p-6">
            {/* Banner Status Kwitansi Lunas */}
            {invoice.status === "PAID" && (
              <div className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <p className="text-sm font-bold">KWITANSI DIGITAL — LUNAS</p>
                  <p className="mt-0.5 text-xs">
                    Pembayaran telah diverifikasi pada{" "}
                    {invoice.paid_at ? formatDateId(invoice.paid_at) : "-"}.
                    Terima kasih atas kepercayaan Anda.
                  </p>
                </div>
              </div>
            )}

            {/* Banner Menunggu Verifikasi */}
            {invoice.status === "PENDING_VERIFICATION" && (
              <div className="mb-6 flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sky-900">
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-sky-600" />
                <div>
                  <p className="text-sm font-bold">
                    Bukti Transfer Diterima — Menunggu Verifikasi
                  </p>
                  <p className="mt-0.5 text-xs">
                    Pengingat WhatsApp otomatis telah dihentikan sementara admin
                    memeriksa mutasi pembayaran Anda.
                  </p>
                </div>
              </div>
            )}

            <div className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Ditagihkan Kepada
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">
                  {customerName}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Jatuh Tempo
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">
                  {formatDateId(invoice.due_date)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Total Tagihan
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-emerald-700">
                  {formatRupiah(invoice.total_amount)}
                </p>
              </div>
            </div>

            <div className="mt-6">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <FileText className="h-4 w-4 text-emerald-600" />
                {invoice.title}
              </h2>

              <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Deskripsi</th>
                      <th className="px-3 py-2.5 text-right font-semibold">
                        Qty
                      </th>
                      <th className="px-4 py-2.5 text-right font-semibold">
                        Subtotal
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {invoice.items.map((item, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-3 text-slate-800">
                          <div className="font-medium">{item.description}</div>
                          <div className="text-xs text-slate-500">
                            @ {formatRupiah(item.unit_price)}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right text-slate-600">
                          {item.quantity}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900">
                          {formatRupiah(item.subtotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50 font-bold">
                    <tr>
                      <td colSpan={2} className="px-4 py-3 text-slate-700">
                        Total Pembayaran
                      </td>
                      <td className="px-4 py-3 text-right text-base text-emerald-700">
                        {formatRupiah(invoice.total_amount)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Instruksi Transfer & QRIS */}
            {invoice.status !== "PAID" && invoice.status !== "CANCELLED" && (
              <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Instruksi Pembayaran
                </h3>
                {business.bank_info?.account_number ? (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        Bank {business.bank_info.bank_name || "-"}
                      </p>
                      <p className="text-base font-extrabold tracking-wide text-slate-900">
                        {business.bank_info.account_number}
                      </p>
                      <p className="text-xs text-slate-500">
                        a.n. {business.bank_info.account_holder || "-"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyRekening(business.bank_info?.account_number)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copied ? "Tersalin!" : "Salin No. Rek"}
                    </button>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-500">
                    Silakan hubungi {business.business_name} untuk detail
                    rekening transfer.
                  </p>
                )}

                {business.bank_info?.qris_image_url && (
                  <div className="mt-3 text-center">
                    <p className="mb-2 text-xs font-semibold text-slate-600">
                      Atau Scan QRIS
                    </p>
                    <img
                      src={business.bank_info.qris_image_url}
                      alt="QRIS Pembayaran"
                      className="mx-auto max-h-60 rounded-xl border border-slate-200 bg-white p-2"
                    />
                  </div>
                )}

                {business.bank_info?.payment_notes && (
                  <p className="mt-2.5 text-xs text-slate-600">
                    Catatan: {business.bank_info.payment_notes}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Form Unggah Bukti Pembayaran Tanpa Login */}
        {canUpload && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              Unggah Bukti Transfer
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Tidak perlu login. Unggah foto/screenshot struk transfer (PNG,
              JPG, WEBP, PDF maksimal 5 MB).
            </p>

            {uploadFeedback && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                {uploadFeedback}
              </div>
            )}

            <form onSubmit={handleUploadProof} className="mt-4 space-y-4">
              <div>
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition hover:border-emerald-500">
                  <Upload className="h-7 w-7 text-emerald-600" />
                  <span className="mt-2 text-xs font-semibold text-slate-700">
                    {file ? file.name : "Pilih file bukti transfer dari galeri"}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    required
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Catatan Tambahan (Opsional)
                </label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Transfer dari BCA a.n. Budi"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <button
                type="submit"
                disabled={uploading || !file}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    Kirim Bukti Pembayaran
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        <p className="text-center text-[11px] text-slate-500">
          Ditenagai oleh <strong className="text-slate-700">TagihWA</strong> —
          Faktur Digital &amp; Pengingat Otomatis UMKM Indonesia
        </p>
      </div>
    </div>
  );
}
