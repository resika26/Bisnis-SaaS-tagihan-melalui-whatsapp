"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Eye,
  FilePlus2,
  Loader2,
  Plus,
  Send,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDateId, formatRupiah } from "@/lib/utils";
import type { Customer, Invoice, InvoiceStatus } from "@/types/database";

interface InvoiceRow extends Omit<Invoice, "customer"> {
  customer?: Pick<Customer, "id" | "name" | "whatsapp_number" | "email">;
}

interface LineItemDraft {
  description: string;
  quantity: number;
  unit_price: number;
}

const FILTER_TABS: Array<{ value: "ALL" | InvoiceStatus; label: string }> = [
  { value: "ALL", label: "Semua" },
  { value: "UNPAID", label: "Belum Dibayar" },
  { value: "PENDING_VERIFICATION", label: "Menunggu Verifikasi" },
  { value: "OVERDUE", label: "Jatuh Tempo" },
  { value: "PAID", label: "Lunas" },
  { value: "DRAFT", label: "Draf" },
];

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"ALL" | InvoiceStatus>("ALL");
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create modal state
  const [showCreate, setShowCreate] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  );
  const [sendNow, setSendNow] = useState(true);
  const [items, setItems] = useState<LineItemDraft[]>([
    { description: "", quantity: 1, unit_price: 0 },
  ]);
  const [creating, setCreating] = useState(false);

  // Inspect modal state
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [inspectData, setInspectData] = useState<{
    invoice: InvoiceRow;
    proofSignedUrl: string | null;
  } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  async function loadAll() {
    setLoading(true);
    const [invRes, custRes] = await Promise.all([
      fetch("/api/invoices"),
      fetch("/api/customers"),
    ]);
    const invJson = await invRes.json().catch(() => ({}));
    const custJson = await custRes.json().catch(() => ({}));
    setInvoices(invJson.invoices || []);
    setCustomers(custJson.customers || []);
    if (custJson.customers?.[0]?.id && !customerId) {
      setCustomerId(custJson.customers[0].id);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadAll();
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") setShowCreate(true);
    const filterParam = params.get("status") as InvoiceStatus | null;
    if (filterParam) setStatusFilter(filterParam);
    const inspectParam = params.get("inspect");
    if (inspectParam) openInspect(inspectParam);
  }, []);

  async function openInspect(id: string) {
    setInspectId(id);
    setInspectData(null);
    const res = await fetch(`/api/invoices/${id}`);
    const json = await res.json().catch(() => null);
    if (res.ok && json) {
      setInspectData({
        invoice: json.invoice,
        proofSignedUrl: json.proofSignedUrl,
      });
    }
  }

  const totalDraft = useMemo(
    () =>
      items.reduce(
        (sum, it) => sum + Number(it.quantity || 0) * Number(it.unit_price || 0),
        0
      ),
    [items]
  );

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setFeedback(null);

    const res = await fetch("/api/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_id: customerId,
        title,
        due_date: dueDate,
        items,
        status: "UNPAID",
        send_now: sendNow,
      }),
    });

    const json = await res.json().catch(() => ({}));
    setCreating(false);

    if (!res.ok) {
      setFeedback(json.error || "Gagal membuat faktur");
      return;
    }

    setShowCreate(false);
    setTitle("");
    setItems([{ description: "", quantity: 1, unit_price: 0 }]);
    setFeedback(
      `Faktur ${json.invoice?.invoice_number} berhasil dibuat` +
        (json.dispatch?.status ? ` (WA: ${json.dispatch.status})` : "")
    );
    await loadAll();
  }

  async function runInvoiceAction(
    id: string,
    action: "approve_paid" | "reject_proof" | "cancel" | "resend_reminder"
  ) {
    setActionBusy(true);
    const res = await fetch(`/api/invoices/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const json = await res.json().catch(() => ({}));
    setActionBusy(false);

    if (!res.ok) {
      setFeedback(json.error || "Aksi gagal dijalankan");
      return;
    }

    setFeedback(
      action === "approve_paid"
        ? "Pembayaran disetujui Lunas & kwitansi WA terkirim!"
        : action === "reject_proof"
        ? "Bukti ditolak, status faktur dikembalikan."
        : action === "resend_reminder"
        ? `Pengingat WA diproses (${json.dispatch?.status || "OK"})`
        : "Faktur dibatalkan."
    );
    setInspectId(null);
    await loadAll();
  }

  function copyPublicLink(token: string) {
    const url = `${window.location.origin}/inv/${token}`;
    navigator.clipboard.writeText(url);
    setFeedback(`Tautan faktur publik disalin: ${url}`);
  }

  const filteredInvoices =
    statusFilter === "ALL"
      ? invoices
      : invoices.filter((inv) => inv.status === statusFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Faktur &amp; Pelacakan Tagihan
          </h1>
          <p className="text-sm text-slate-600">
            Buat tagihan baru, kirim pengingat WA, dan verifikasi bukti transfer
            pelanggan.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
        >
          <FilePlus2 className="h-4 w-4" />
          Buat Faktur Kilat
        </button>
      </div>

      {feedback && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setStatusFilter(tab.value)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              statusFilter === tab.value
                ? "bg-slate-900 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Invoices Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Faktur</th>
                  <th className="px-4 py-3 font-semibold">Pelanggan</th>
                  <th className="px-4 py-3 font-semibold">Jatuh Tempo</th>
                  <th className="px-4 py-3 font-semibold">Nominal</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">
                        {inv.invoice_number}
                      </div>
                      <div className="text-xs text-slate-500">{inv.title}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">
                        {inv.customer?.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {inv.customer?.whatsapp_number}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDateId(inv.due_date)}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {formatRupiah(inv.total_amount)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          title="Salin Link Faktur Publik"
                          onClick={() => copyPublicLink(inv.public_token)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Detail & Verifikasi"
                          onClick={() => openInspect(inv.id)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {(inv.status === "UNPAID" || inv.status === "OVERDUE") && (
                          <button
                            type="button"
                            title="Kirim Pengingat WA Sekarang"
                            onClick={() =>
                              runInvoiceAction(inv.id, "resend_reminder")
                            }
                            className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                          >
                            <Send className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredInvoices.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-10 text-center text-xs text-slate-500"
                    >
                      Tidak ada faktur pada filter ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Buat Faktur */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">
                Buat Faktur Baru
              </h2>
              <button type="button" onClick={() => setShowCreate(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            {customers.length === 0 ? (
              <div className="mt-4 rounded-xl bg-amber-50 p-4 text-xs text-amber-800">
                Anda belum memiliki data pelanggan. Silakan tambahkan pelanggan
                terlebih dahulu di menu <strong>Pelanggan</strong>.
              </div>
            ) : (
              <form onSubmit={handleCreateInvoice} className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Pilih Pelanggan *
                  </label>
                  <select
                    required
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.whatsapp_number})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Judul Tagihan *
                    </label>
                    <input
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Sewa Kamar Kos No. 04"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Tanggal Jatuh Tempo *
                    </label>
                    <input
                      type="date"
                      required
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">
                      Rincian Item Jasa
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setItems([
                          ...items,
                          { description: "", quantity: 1, unit_price: 0 },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Tambah Item
                    </button>
                  </div>

                  {items.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <input
                        required
                        placeholder="Deskripsi item"
                        value={item.description}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx].description = e.target.value;
                          setItems(next);
                        }}
                        className="col-span-6 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        min={1}
                        required
                        value={item.quantity}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx].quantity = Number(e.target.value);
                          setItems(next);
                        }}
                        className="col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        required
                        placeholder="Harga"
                        value={item.unit_price}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx].unit_price = Number(e.target.value);
                          setItems(next);
                        }}
                        className="col-span-3 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={items.length === 1}
                        onClick={() =>
                          setItems(items.filter((_, i) => i !== idx))
                        }
                        className="col-span-1 flex items-center justify-center text-rose-500 disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}

                  <div className="flex justify-end pt-2 text-sm font-extrabold text-slate-900">
                    Total: {formatRupiah(totalDraft)}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={sendNow}
                    onChange={(e) => setSendNow(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Langsung kirim notifikasi tagihan ke WhatsApp pelanggan
                </label>

                <button
                  type="submit"
                  disabled={creating}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {creating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Simpan & Terbitkan Faktur"
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal Detail & Verifikasi Bukti Transfer */}
      {inspectId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">
                Detail &amp; Verifikasi Faktur
              </h2>
              <button type="button" onClick={() => setInspectId(null)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            {!inspectData ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3.5">
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      {inspectData.invoice.invoice_number}
                    </p>
                    <p className="text-xs text-slate-500">
                      {inspectData.invoice.customer?.name} •{" "}
                      {formatRupiah(inspectData.invoice.total_amount)}
                    </p>
                  </div>
                  <StatusBadge status={inspectData.invoice.status} />
                </div>

                {inspectData.proofSignedUrl ? (
                  <div>
                    <p className="mb-1.5 text-xs font-bold text-slate-700">
                      Bukti Transfer Pelanggan:
                    </p>
                    <img
                      src={inspectData.proofSignedUrl}
                      alt="Bukti Pembayaran"
                      className="max-h-72 w-full rounded-xl border border-slate-200 object-contain"
                    />
                    {inspectData.invoice.proof_notes && (
                      <p className="mt-2 text-xs text-slate-600">
                        Catatan: {inspectData.invoice.proof_notes}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
                    Pelanggan belum mengunggah bukti pembayaran.
                  </p>
                )}

                <div className="flex flex-wrap gap-2 pt-2">
                  {inspectData.invoice.status !== "PAID" &&
                    inspectData.invoice.status !== "CANCELLED" && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          runInvoiceAction(
                            inspectData.invoice.id,
                            "approve_paid"
                          )
                        }
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Setujui Lunas &amp; Kirim Kwitansi
                      </button>
                    )}

                  {inspectData.invoice.status === "PENDING_VERIFICATION" && (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() =>
                        runInvoiceAction(inspectData.invoice.id, "reject_proof")
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-300 px-3.5 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                    >
                      <XCircle className="h-4 w-4" />
                      Tolak Bukti
                    </button>
                  )}

                  {inspectData.invoice.status !== "PAID" &&
                    inspectData.invoice.status !== "CANCELLED" && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          runInvoiceAction(inspectData.invoice.id, "cancel")
                        }
                        className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                      >
                        Batalkan Faktur
                      </button>
                    )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
