"use client";

import { useEffect, useState } from "react";
import {
  FileSpreadsheet,
  Loader2,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import type { Customer } from "@/types/database";

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Add customer state
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [waNumber, setWaNumber] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [lawfulConfirmed, setLawfulConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);

  // CSV Import state
  const [showCsv, setShowCsv] = useState(false);
  const [csvText, setCsvText] = useState(
    "nama,nomor_wa,email,catatan\nBudi Santoso,081234567890,budi@contoh.id,Kamar 04\nSiti Aminah,6285712345678,,Paket Internet 30Mbps"
  );
  const [csvLawful, setCsvLawful] = useState(false);

  async function loadCustomers() {
    setLoading(true);
    const res = await fetch("/api/customers");
    const json = await res.json().catch(() => ({}));
    setCustomers(json.customers || []);
    setLoading(false);
  }

  useEffect(() => {
    loadCustomers();
  }, []);

  async function handleAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    const res = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        whatsapp_number: waNumber,
        email,
        notes,
        lawful_basis_confirmed: lawfulConfirmed,
      }),
    });

    const json = await res.json().catch(() => ({}));
    setSaving(false);

    if (!res.ok) {
      setFeedback(json.error || "Gagal menambah pelanggan");
      return;
    }

    setShowAdd(false);
    setName("");
    setWaNumber("");
    setEmail("");
    setNotes("");
    setLawfulConfirmed(false);
    setFeedback("Pelanggan berhasil ditambahkan.");
    await loadCustomers();
  }

  async function handleImportCsv(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    const res = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        csv: csvText,
        lawful_basis_confirmed: csvLawful,
      }),
    });

    const json = await res.json().catch(() => ({}));
    setSaving(false);

    if (!res.ok) {
      setFeedback(json.error || "Gagal mengimpor CSV");
      return;
    }

    setShowCsv(false);
    setFeedback(
      `Berhasil mengimpor ${json.importedCount} pelanggan` +
        (json.skippedErrors?.length
          ? ` (${json.skippedErrors.length} baris dilewati)`
          : "")
    );
    await loadCustomers();
  }

  async function handleDelete(customer: Customer) {
    if (
      !window.confirm(
        `Hapus permanen data pelanggan "${customer.name}" sesuai hak penghapusan UU PDP? Semua faktur terkait juga akan terhapus.`
      )
    ) {
      return;
    }

    const res = await fetch(`/api/customers/${customer.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setFeedback(`Data "${customer.name}" berhasil dihapus.`);
      await loadCustomers();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Daftar Pelanggan
          </h1>
          <p className="text-sm text-slate-600">
            Kelola kontak WhatsApp pelanggan dengan kepatuhan UU PDP No. 27/2022.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setShowCsv(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Impor CSV
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <UserPlus className="h-4 w-4" />
            Tambah Pelanggan
          </button>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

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
                  <th className="px-4 py-3 font-semibold">Nama Pelanggan</th>
                  <th className="px-4 py-3 font-semibold">WhatsApp</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Catatan</th>
                  <th className="px-4 py-3 text-right font-semibold">
                    Hapus (UU PDP)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {c.name}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-emerald-700">
                      +{c.whatsapp_number}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {c.email || "-"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {c.notes || "-"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
                        title="Hapus Data Pelanggan (UU PDP)"
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {customers.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-10 text-center text-xs text-slate-500"
                    >
                      Belum ada pelanggan. Tambahkan manual atau impor CSV.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah Pelanggan */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">
                Tambah Pelanggan
              </h2>
              <button type="button" onClick={() => setShowAdd(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleAddCustomer} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Lengkap / Perusahaan *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nomor WhatsApp (otomatis dinormalisasi ke 628xxx) *
                </label>
                <input
                  required
                  value={waNumber}
                  onChange={(e) => setWaNumber(e.target.value)}
                  placeholder="081234567890"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Email (Opsional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="pelanggan@email.com"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Catatan (Nomor Kamar / Paket Jasa)
                </label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Kamar 04 / Paket Bisnis"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <label className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-slate-700">
                <input
                  type="checkbox"
                  required
                  checked={lawfulConfirmed}
                  onChange={(e) => setLawfulConfirmed(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>
                  <strong className="inline-flex items-center gap-1 text-emerald-800">
                    <ShieldCheck className="h-3.5 w-3.5" /> Kepatuhan UU PDP:
                  </strong>{" "}
                  Saya menyatakan pelanggan ini memiliki hubungan transaksi sah
                  dengan usaha saya.
                </span>
              </label>

              <button
                type="submit"
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Simpan Pelanggan"
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Impor CSV */}
      {showCsv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">
                Impor Pelanggan via CSV
              </h2>
              <button type="button" onClick={() => setShowCsv(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleImportCsv} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Format: <code>nama,nomor_wa,email,catatan</code>
                </label>
                <textarea
                  rows={6}
                  required
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs"
                />
              </div>

              <label className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-slate-700">
                <input
                  type="checkbox"
                  required
                  checked={csvLawful}
                  onChange={(e) => setCsvLawful(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>
                  Seluruh kontak pada CSV memiliki hubungan transaksi sah sesuai
                  UU No. 27 Tahun 2022 (UU PDP).
                </span>
              </label>

              <button
                type="submit"
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Impor Sekarang"
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
