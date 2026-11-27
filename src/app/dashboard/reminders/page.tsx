"use client";

import { useEffect, useState } from "react";
import { Bell, CheckCircle2, Clock, Loader2, Save } from "lucide-react";
import { renderReminderTemplate } from "@/lib/reminders/engine";
import type { ReminderLog, ReminderRule, ReminderTriggerType } from "@/types/database";

const TRIGGER_LABELS: Record<ReminderTriggerType, string> = {
  ON_CREATE: "Saat Faktur Terbit",
  H_MINUS_3: "H-3 Sebelum Jatuh Tempo",
  H_ZERO: "Hari-H Jatuh Tempo",
  H_PLUS_3: "H+3 Lewat Jatuh Tempo",
};

const VARIABLES = [
  "{nama}",
  "{nominal}",
  "{jatuh_tempo}",
  "{link_invoice}",
  "{nama_bisnis}",
  "{nomor_invoice}",
];

export default function RemindersPage() {
  const [rules, setRules] = useState<ReminderRule[]>([]);
  const [logs, setLogs] = useState<
    Array<ReminderLog & { invoice?: { invoice_number: string; title: string } }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function loadData() {
    setLoading(true);
    const res = await fetch("/api/reminders");
    const json = await res.json().catch(() => ({}));
    setRules(json.rules || []);
    setLogs(json.logs || []);
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSaveRules(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    const res = await fetch("/api/reminders", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rules: rules.map((r) => ({
          trigger_type: r.trigger_type,
          message_template: r.message_template,
          is_active: r.is_active,
        })),
      }),
    });

    setSaving(false);
    if (res.ok) {
      setFeedback("Templat dan aturan pengingat WA berhasil disimpan!");
    } else {
      setFeedback("Gagal menyimpan aturan pengingat.");
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Aturan &amp; Templat Pengingat WA
          </h1>
          <p className="text-sm text-slate-600">
            Pengiriman otomatis hanya aktif pada pukul 08.00–20.00 WIB dengan
            jeda acak 5–15 detik antar pesan.
          </p>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {feedback}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
        <span className="font-bold text-slate-700">Variabel tersedia:</span>
        {VARIABLES.map((v) => (
          <code
            key={v}
            className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800"
          >
            {v}
          </code>
        ))}
      </div>

      <form onSubmit={handleSaveRules} className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-2">
          {rules.map((rule, idx) => (
            <div
              key={rule.trigger_type}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-emerald-600" />
                  <h2 className="text-sm font-bold text-slate-900">
                    {TRIGGER_LABELS[rule.trigger_type]}
                  </h2>
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={rule.is_active}
                    onChange={(e) => {
                      const next = [...rules];
                      next[idx] = { ...rule, is_active: e.target.checked };
                      setRules(next);
                    }}
                    className="rounded border-slate-300"
                  />
                  Aktif
                </label>
              </div>

              <textarea
                rows={5}
                value={rule.message_template}
                onChange={(e) => {
                  const next = [...rules];
                  next[idx] = { ...rule, message_template: e.target.value };
                  setRules(next);
                }}
                className="mt-3 w-full rounded-xl border border-slate-300 p-3 text-xs leading-relaxed outline-none focus:border-emerald-500"
              />

              <div className="mt-3 rounded-xl bg-[#e7ffdb] p-3 text-[11px] leading-relaxed text-slate-800 whitespace-pre-line">
                {renderReminderTemplate(rule.message_template, {
                  nama: "Budi Santoso",
                  nominal: 1500000,
                  jatuh_tempo: "2026-12-01",
                  link_invoice: "https://tagihwa.id/inv/abc123",
                  nama_bisnis: "Usaha Anda",
                  nomor_invoice: "INV-20261126-01",
                  judul_tagihan: "Sewa Kamar 04",
                })}
              </div>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Simpan Semua Templat Pengingat
        </button>
      </form>

      {/* Log Riwayat Pengiriman */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-emerald-600" />
          <h2 className="text-base font-bold text-slate-900">
            Riwayat &amp; Antrean Pengiriman WhatsApp
          </h2>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-4 font-semibold">Faktur</th>
                <th className="py-2 pr-4 font-semibold">Pemicu</th>
                <th className="py-2 pr-4 font-semibold">Status</th>
                <th className="py-2 font-semibold">Waktu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900">
                    {log.invoice?.invoice_number || log.invoice_id}
                  </td>
                  <td className="py-2.5 pr-4 font-mono">{log.trigger_type}</td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`rounded-full px-2 py-0.5 font-bold ${
                        log.delivery_status === "SENT"
                          ? "bg-emerald-50 text-emerald-700"
                          : log.delivery_status === "QUEUED"
                          ? "bg-amber-50 text-amber-700"
                          : log.delivery_status === "CANCELLED"
                          ? "bg-slate-100 text-slate-600"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {log.delivery_status}
                    </span>
                  </td>
                  <td className="py-2.5 text-slate-500">
                    {new Date(log.sent_at || log.created_at).toLocaleString(
                      "id-ID"
                    )}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">
                    Belum ada riwayat pengiriman pesan WhatsApp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
