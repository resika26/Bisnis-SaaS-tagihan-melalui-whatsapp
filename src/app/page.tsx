import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  GraduationCap,
  HeartHandshake,
  Lock,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Users,
  Wifi,
} from "lucide-react";
import { SUBSCRIPTION_PLANS } from "@/lib/plans";

const TARGET_SEGMENTS = [
  {
    icon: Building2,
    title: "Kos-Kosan & Kontrakan",
    problem: "Puluhan tanggal jatuh tempo sewa berbeda tiap bulan & cek transfer manual.",
    value: "Pengingat sewa otomatis H-3 & hari-H ke WA penyewa beserta tautan unggah bukti bayar.",
  },
  {
    icon: Wifi,
    title: "Penyedia Internet (RT/RW Net)",
    problem: "Pelanggan sering menunda bayar iuran bulanan jika tidak diingatkan tepat waktu.",
    value: "Penagihan terjadwal otomatis tiap bulan sehingga keterlambatan bayar turun drastis.",
  },
  {
    icon: HeartHandshake,
    title: "Vendor Wedding & Acara",
    problem: "Pembayaran booking fee, termin, dan pelunasan H-7 acara sering terlewat ditagih.",
    value: "Jadwal pengingat otomatis berdasarkan tanggal jatuh tempo termin yang disepakati.",
  },
  {
    icon: Sparkles,
    title: "Agensi Digital & Freelancer",
    problem: "Klien telat bayar invoice proyek & rasa sungkan menagih terus-menerus.",
    value: "Faktur profesional dan pengingat formal yang menjaga wibawa bisnis Anda.",
  },
  {
    icon: GraduationCap,
    title: "Lembaga Kursus, Bimbel & Gym",
    problem: "Ratusan murid/anggota dengan jadwal SPP atau iuran keanggotaan bulanan.",
    value: "Rekap status bayar real-time dalam satu dasbor dan notifikasi otomatis ke wali murid.",
  },
];

const FLOW_STEPS = [
  {
    step: "01",
    title: "Onboarding Bisnis",
    desc: "Daftar, lengkapi profil usaha, rekening/QRIS, dan hubungkan WhatsApp bisnis Anda.",
  },
  {
    step: "02",
    title: "Buat Faktur Kilat",
    desc: "Tambahkan pelanggan dan buat faktur dengan nominal otomatis & jadwal pengingat.",
  },
  {
    step: "03",
    title: "Cron Worker Harian",
    desc: "Worker memindai tagihan UNPAID/OVERDUE di jam etis 08.00–20.00 WIB.",
  },
  {
    step: "04",
    title: "Kirim WA Berjenjang",
    desc: "Pesan sopan terkirim di H-3, H-0, H+3 dengan jeda acak 5–15 detik anti-spam.",
  },
  {
    step: "05",
    title: "Unggah Bukti Tanpa Login",
    desc: "Klien buka tautan /inv/token dari WA, transfer/QRIS, lalu unggah bukti bayar.",
  },
  {
    step: "06",
    title: "Verifikasi & Kwitansi WA",
    desc: "Klik Setujui Lunas, kwitansi digital terkirim ke WA klien & pengingat berhenti.",
  },
];

export default function LandingPage() {
  const plans = Object.values(SUBSCRIPTION_PLANS);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <MessageSquareText className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                Tagih<span className="text-emerald-600">WA</span>
              </span>
              <span className="ml-2 hidden rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 sm:inline-block">
                Micro-SaaS
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#segmen" className="hover:text-emerald-600">
              Untuk Siapa
            </a>
            <a href="#alur" className="hover:text-emerald-600">
              Cara Kerja
            </a>
            <a href="#keamanan" className="hover:text-emerald-600">
              Anti-Spam &amp; UU PDP
            </a>
            <a href="#harga" className="hover:text-emerald-600">
              Harga
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Masuk
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              Mulai Gratis
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-white via-emerald-50/30 to-slate-50 py-16 sm:py-24">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-800">
              <BellRing className="h-3.5 w-3.5" />
              Asisten Penagihan Piutang &amp; Pelacakan Faktur via WhatsApp
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.15]">
              Tagih Pembayaran Jasa{" "}
              <span className="text-emerald-600">Tepat Waktu via WhatsApp</span>{" "}
              Tanpa Rasa Sungkan
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Platform SaaS Multi-Tenant untuk pemilik kos, RT/RW Net, vendor
              acara, agensi, dan lembaga kursus di Indonesia. Kirim pengingat
              otomatis H-3, Hari-H, dan H+3 dengan tautan faktur publik tanpa
              login.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700"
              >
                Coba Gratis 10 Faktur/Bulan
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/inv/demo"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                <FileCheck2 className="h-4 w-4 text-emerald-600" />
                Lihat Demo Faktur Publik
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Koneksi Nomor WA Bisnis Sendiri
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Kill-Switch Otomatis Saat Bukti Diunggah
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Kepatuhan UU PDP No. 27/2022
              </span>
            </div>
          </div>

          {/* Mock WA Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/70">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 font-bold text-sm">
                    KM
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Kos Melati Residence
                    </p>
                    <p className="text-xs text-emerald-600 font-medium">
                      WhatsApp Business Terhubung
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                  Pengingat H-3
                </span>
              </div>

              <div className="mt-4 rounded-xl bg-[#e7ffdb] p-4 text-sm text-slate-800 shadow-inner">
                <p className="leading-relaxed">
                  Halo <strong>Budi Santoso</strong>, ini adalah pengingat ramah
                  dari <strong>Kos Melati Residence</strong> bahwa tagihan{" "}
                  <strong>Sewa Kamar No. 04</strong> sebesar{" "}
                  <strong>Rp 1.650.000</strong> akan jatuh tempo dalam 3 hari
                  pada <strong>1 Des 2026</strong>.
                </p>
                <p className="mt-3 text-xs text-emerald-800 underline">
                  https://tagihwa.id/inv/demo
                </p>
                <div className="mt-2 text-right text-[10px] text-slate-500">
                  09:00 WIB ✓✓
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-xs text-slate-500">Status Saat Ini</p>
                  <p className="text-sm font-bold text-slate-900">
                    Menunggu Pembayaran
                  </p>
                </div>
                <Link
                  href="/inv/demo"
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Buka Portal Bayar
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Segmen Target Pasar */}
      <section id="segmen" className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              Fokus Segmen Usaha
            </p>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Dirancang Khusus untuk Transaksi Berulang &amp; Pembayaran Termin
            </h2>
            <p className="mt-3 text-slate-600">
              Menggantikan pencatatan spreadsheet dan penagihan manual satu per
              satu agar arus kas usaha jasa tetap sehat.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {TARGET_SEGMENTS.map((seg) => {
              const Icon = seg.icon;
              return (
                <div
                  key={seg.title}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-emerald-300 hover:shadow-md"
                >
                  <div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-slate-900">
                      {seg.title}
                    </h3>
                    <p className="mt-2 text-xs font-medium text-rose-600">
                      Masalah: {seg.problem}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {seg.value}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Alur Kerja End-to-End */}
      <section id="alur" className="border-y border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              Alur Kerja Otomatis
            </p>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Dari Pembuatan Faktur hingga Kwitansi Lunas dalam 6 Langkah
            </h2>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6"
              >
                <span className="inline-flex rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white">
                  Tahap {item.step}
                </span>
                <h3 className="mt-3 text-base font-bold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Keamanan & Anti-Spam */}
      <section id="keamanan" className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <Clock className="h-6 w-6 text-emerald-600" />
              <h3 className="mt-3 text-base font-bold">
                Jam Etis &amp; Jeda Acak Anti-Spam
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Pesan hanya dikirim pukul 08.00–20.00 WIB dengan jeda acak 5–15
                detik antar-pesan dan proteksi anti-duplikasi (idempotensi).
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <Lock className="h-6 w-6 text-emerald-600" />
              <h3 className="mt-3 text-base font-bold">
                Isolasi Multi-Tenant RLS &amp; Enkripsi
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Setiap bisnis terisolasi dengan PostgreSQL Row Level Security.
                Token API WhatsApp dienkripsi AES-256-GCM di server dan tidak
                pernah dikirim ke browser.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <ShieldCheck className="h-6 w-6 text-emerald-600" />
              <h3 className="mt-3 text-base font-bold">
                Kill-Switch &amp; Kepatuhan UU PDP
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Pengingat otomatis berhenti saat bukti transfer diunggah.
                Mendukung hak penghapusan data pelanggan sesuai UU No. 27 Tahun
                2022.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Harga Paket SaaS */}
      <section id="harga" className="border-t border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              Paket Berlangganan
            </p>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Mulai Gratis, Upgrade Saat Bisnis Bertumbuh
            </h2>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {plans.map((plan) => {
              const highlighted = plan.id === "business";
              return (
                <div
                  key={plan.id}
                  className={`flex flex-col justify-between rounded-2xl border p-7 ${
                    highlighted
                      ? "border-emerald-500 bg-emerald-50/30 shadow-lg shadow-emerald-600/10 ring-1 ring-emerald-500"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-slate-900">
                        {plan.name}
                      </h3>
                      {highlighted && (
                        <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
                          Populer
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm text-slate-600">
                      {plan.description}
                    </p>
                    <div className="mt-5 flex items-baseline gap-1">
                      <span className="text-3xl font-extrabold text-slate-900">
                        {plan.priceLabel}
                      </span>
                      <span className="text-sm text-slate-500">/bulan</span>
                    </div>

                    <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href="/register"
                    className={`mt-8 block w-full rounded-xl py-3 text-center text-sm font-bold transition ${
                      highlighted
                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                        : "bg-slate-900 text-white hover:bg-slate-800"
                    }`}
                  >
                    Pilih Paket {plan.name}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-900 py-10 text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 text-white font-bold">
            <Users className="h-4 w-4 text-emerald-400" />
            TagihWA — Micro-SaaS Penagihan Jasa WhatsApp Indonesia
          </div>
          <p className="text-xs">
            Dibangun dengan Next.js, TypeScript, Tailwind CSS &amp; Supabase RLS.
          </p>
        </div>
      </footer>
    </div>
  );
}
