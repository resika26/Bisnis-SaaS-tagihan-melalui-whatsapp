"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  QrCode,
  Save,
  Smartphone,
  Upload,
} from "lucide-react";
import { SUBSCRIPTION_PLANS } from "@/lib/plans";
import type { Tenant, WaProviderType } from "@/types/database";

export default function SettingsPage() {
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [businessName, setBusinessName] = useState("");
  const [category, setCategory] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [qrisUrl, setQrisUrl] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [waProvider, setWaProvider] = useState<WaProviderType>("mock");
  const [waPhone, setWaPhone] = useState("");
  const [waToken, setWaToken] = useState("");

  useEffect(() => {
    async function load() {
      const res = await fetch("/api/tenant");
      const json = await res.json().catch(() => ({}));
      const t = json.tenant as Tenant | null;
      if (t) {
        setTenant(t);
        setBusinessName(t.business_name);
        setCategory(t.business_category || "Lainnya");
        setLogoUrl(t.logo_url || "");
        setBankName(t.bank_info?.bank_name || "");
        setAccountNumber(t.bank_info?.account_number || "");
        setAccountHolder(t.bank_info?.account_holder || "");
        setQrisUrl(t.bank_info?.qris_image_url || "");
        setPaymentNotes(t.bank_info?.payment_notes || "");
        setWaProvider(t.wa_provider_type);
        setWaPhone(t.wa_phone_number || "");
      }
      setLoading(false);
    }
    load();
  }, []);

  async function handleAssetUpload(file: File, kind: "logo" | "qris") {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", kind);
    const res = await fetch("/api/upload/asset", { method: "POST", body: fd });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.url) {
      if (kind === "logo") setLogoUrl(json.url);
      else setQrisUrl(json.url);
      setFeedback(`Gambar ${kind.toUpperCase()} berhasil diunggah. Klik Simpan.`);
    } else {
      setFeedback(json.error || "Gagal mengunggah gambar");
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    const res = await fetch("/api/tenant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        business_name: businessName,
        business_category: category,
        logo_url: logoUrl || null,
        bank_info: {
          bank_name: bankName,
          account_number: accountNumber,
          account_holder: accountHolder,
          qris_image_url: qrisUrl,
          payment_notes: paymentNotes,
        },
        wa_provider_type: waProvider,
        wa_phone_number: waPhone || null,
        wa_provider_token: waToken || undefined,
      }),
    });

    const json = await res.json().catch(() => ({}));
    setSaving(false);
    if (res.ok) {
      setTenant(json.tenant);
      setWaToken("");
      setFeedback("Pengaturan bisnis & WhatsApp berhasil diperbarui!");
    } else {
      setFeedback(json.error || "Gagal menyimpan pengaturan");
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
      </div>
    );
  }

  const plan = tenant
    ? SUBSCRIPTION_PLANS[tenant.subscription_plan]
    : SUBSCRIPTION_PLANS.free;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Pengaturan Bisnis, Rekening &amp; WhatsApp
        </h1>
        <p className="text-sm text-slate-600">
          Atur identitas faktur, QRIS/rekening, dan token gateway WhatsApp
          terenkripsi.
        </p>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {feedback}
        </div>
      )}

      {/* Paket Saat Ini */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
        <div>
          <p className="text-xs font-bold uppercase text-emerald-700">
            Paket Langganan Aktif
          </p>
          <p className="text-lg font-extrabold text-slate-900">
            {plan.name} — {plan.priceLabel}/bulan
          </p>
          <p className="text-xs text-slate-600">{plan.description}</p>
        </div>
        <span className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white">
          Kuota:{" "}
          {plan.monthlyInvoiceLimit === null
            ? "Tanpa Batas"
            : `${plan.monthlyInvoiceLimit} Faktur / Bulan`}
        </span>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Profil Bisnis & Logo */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              Profil Usaha &amp; Logo
            </h2>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nama Usaha
              </label>
              <input
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Logo Bisnis (tampil di halaman faktur publik)
              </label>
              <div className="flex items-center gap-3">
                {logoUrl && (
                  <img
                    src={logoUrl}
                    alt="Logo"
                    className="h-12 w-12 rounded-xl border border-slate-200 object-cover"
                  />
                )}
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5" />
                  Unggah Logo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleAssetUpload(f, "logo");
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <h3 className="pt-2 text-sm font-bold text-slate-900">
              Rekening Bank &amp; QRIS
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                placeholder="Nama Bank (BCA/BRI)"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="Nomor Rekening"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <input
              placeholder="Atas Nama Rekening"
              value={accountHolder}
              onChange={(e) => setAccountHolder(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              placeholder="Catatan pembayaran (opsional)"
              value={paymentNotes}
              onChange={(e) => setPaymentNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Gambar QRIS Statis (Opsional)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <QrCode className="h-3.5 w-3.5" />
                {qrisUrl ? "Ganti Gambar QRIS" : "Unggah Gambar QRIS"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleAssetUpload(f, "qris");
                  }}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Koneksi WhatsApp Gateway */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900">
                Koneksi WhatsApp Bisnis
              </h2>
            </div>

            <p className="text-xs text-slate-600">
              Pesan penagihan dikirim menggunakan nomor WhatsApp usaha Anda
              sendiri melalui adapter gateway. Token dienkripsi AES-256-GCM di
              server dan tidak pernah dikirim ke browser.
            </p>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Adapter Penyedia WhatsApp
              </label>
              <select
                value={waProvider}
                onChange={(e) =>
                  setWaProvider(e.target.value as WaProviderType)
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="mock">Sandbox / Simulasi Lokal (Gratis)</option>
                <option value="fonnte">Fonnte API</option>
                <option value="wablas">Wablas API</option>
                <option value="cloud_api">Meta WhatsApp Cloud API</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nomor WhatsApp Bisnis / Phone Number ID
              </label>
              <input
                value={waPhone}
                onChange={(e) => setWaPhone(e.target.value)}
                placeholder="62812xxxx"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            {waProvider !== "mock" && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Perbarui API Token Gateway (kosongkan jika tidak mengubah)
                </label>
                <input
                  type="password"
                  value={waToken}
                  onChange={(e) => setWaToken(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>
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
          Simpan Perubahan
        </button>
      </form>
    </div>
  );
}
