"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, CheckCircle2, Loader2, Smartphone } from "lucide-react";

const CATEGORIES = [
  "Kos-Kosan & Kontrakan",
  "Penyedia Internet (RT/RW Net)",
  "Vendor Pernikahan & Acara",
  "Agensi Digital & Freelancer",
  "Lembaga Kursus, Bimbel & Gym",
  "Lainnya",
];

export default function OnboardingPage() {
  const router = useRouter();
  const [businessName, setBusinessName] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [bankName, setBankName] = useState("BCA");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [waProvider, setWaProvider] = useState<"mock" | "fonnte" | "wablas" | "cloud_api">("mock");
  const [waPhone, setWaPhone] = useState("");
  const [waToken, setWaToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/tenant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        business_name: businessName,
        business_category: category,
        bank_info: {
          bank_name: bankName,
          account_number: accountNumber,
          account_holder: accountHolder,
        },
        wa_provider_type: waProvider,
        wa_phone_number: waPhone || null,
        wa_provider_token: waToken || undefined,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Gagal menyimpan profil bisnis");
      setLoading(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
              Setup Workspace Bisnis Anda
            </h1>
            <p className="text-xs text-slate-600 sm:text-sm">
              Lengkapi identitas usaha, rekening pembayaran, dan koneksi
              WhatsApp bisnis Anda.
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          <div className="space-y-4 rounded-xl border border-slate-200 p-4">
            <h2 className="text-sm font-bold text-slate-900">
              1. Profil Usaha
            </h2>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nama Bisnis / Usaha *
              </label>
              <input
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Contoh: Kos Melati Residence / Studio Foto Senja"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Kategori Bisnis
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-slate-200 p-4">
            <h2 className="text-sm font-bold text-slate-900">
              2. Instruksi Pembayaran (Tampil di Faktur Publik)
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Bank
                </label>
                <input
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="BCA / Mandiri / BRI"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nomor Rekening
                </label>
                <input
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="1234567890"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Atas Nama
                </label>
                <input
                  value={accountHolder}
                  onChange={(e) => setAccountHolder(e.target.value)}
                  placeholder="Nama Pemilik Rekening"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900">
                3. Koneksi WhatsApp Bisnis Mandiri
              </h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Penyedia Gateway WA
                </label>
                <select
                  value={waProvider}
                  onChange={(e) =>
                    setWaProvider(
                      e.target.value as "mock" | "fonnte" | "wablas" | "cloud_api"
                    )
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
                >
                  <option value="mock">Mode Sandbox / Simulasi (Gratis)</option>
                  <option value="fonnte">Fonnte Gateway API</option>
                  <option value="wablas">Wablas Gateway API</option>
                  <option value="cloud_api">Meta WhatsApp Cloud API</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nomor WA Bisnis / Phone Number ID
                </label>
                <input
                  value={waPhone}
                  onChange={(e) => setWaPhone(e.target.value)}
                  placeholder="0812xxxx atau Phone ID"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {waProvider !== "mock" && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  API Token Gateway (Disimpan terenkripsi AES-256-GCM)
                </label>
                <input
                  type="password"
                  value={waToken}
                  onChange={(e) => setWaToken(e.target.value)}
                  placeholder="Tempel token API gateway Anda"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Simpan &amp; Masuk ke Dasbor
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
