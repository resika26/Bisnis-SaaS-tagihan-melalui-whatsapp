import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FilePlus2,
  Wallet,
} from "lucide-react";
import { getAuthenticatedContext } from "@/lib/auth/tenant";
import { createClient } from "@/lib/supabase/server";
import { formatDateId, formatRupiah } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/status-badge";
import type { Customer, Invoice } from "@/types/database";

export default async function DashboardOverviewPage() {
  const ctx = await getAuthenticatedContext();
  if (!ctx.tenant) return null;

  const supabase = await createClient();
  const { data: invoicesData } = await supabase
    .from("invoices")
    .select("*, customer:customers(id, name, whatsapp_number)")
    .eq("tenant_id", ctx.tenant.id)
    .order("created_at", { ascending: false });

  const invoices = (invoicesData || []) as unknown as Array<
    Invoice & { customer: Pick<Customer, "id" | "name" | "whatsapp_number"> }
  >;

  const totalPaid = invoices
    .filter((i) => i.status === "PAID")
    .reduce((acc, i) => acc + Number(i.total_amount), 0);

  const totalUnpaid = invoices
    .filter((i) => i.status === "UNPAID")
    .reduce((acc, i) => acc + Number(i.total_amount), 0);

  const totalPendingVerify = invoices
    .filter((i) => i.status === "PENDING_VERIFICATION")
    .reduce((acc, i) => acc + Number(i.total_amount), 0);

  const totalOverdue = invoices
    .filter((i) => i.status === "OVERDUE")
    .reduce((acc, i) => acc + Number(i.total_amount), 0);

  const pendingVerificationList = invoices.filter(
    (i) => i.status === "PENDING_VERIFICATION"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Ringkasan Arus Kas
          </h1>
          <p className="text-sm text-slate-600">
            Pantau status faktur, bukti transfer masuk, dan pengingat WhatsApp.
          </p>
        </div>

        <Link
          href="/dashboard/invoices?new=1"
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
        >
          <FilePlus2 className="h-4 w-4" />
          Buat Faktur Baru
        </Link>
      </div>

      {/* Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Total Tertagih (Lunas)
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatRupiah(totalPaid)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Menunggu Pembayaran
            </span>
            <Wallet className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatRupiah(totalUnpaid)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Menunggu Verifikasi
            </span>
            <Clock className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-sky-700">
            {formatRupiah(totalPendingVerify)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Lewat Jatuh Tempo
            </span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-rose-700">
            {formatRupiah(totalOverdue)}
          </p>
        </div>
      </div>

      {/* Antrean Verifikasi Bukti Transfer */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            Bukti Transfer Menunggu Verifikasi ({pendingVerificationList.length})
          </h2>
          <Link
            href="/dashboard/invoices?status=PENDING_VERIFICATION"
            className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:underline"
          >
            Kelola Semua
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {pendingVerificationList.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
            Belum ada bukti transfer baru yang perlu diverifikasi saat ini.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {pendingVerificationList.slice(0, 5).map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {inv.customer?.name} — {inv.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {inv.invoice_number} • Diunggah{" "}
                    {inv.proof_uploaded_at
                      ? formatDateId(inv.proof_uploaded_at)
                      : "-"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-slate-900">
                    {formatRupiah(inv.total_amount)}
                  </span>
                  <Link
                    href={`/dashboard/invoices?inspect=${inv.id}`}
                    className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-700"
                  >
                    Periksa Bukti
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Faktur Terbaru */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Faktur Terbaru</h2>
          <Link
            href="/dashboard/invoices"
            className="text-xs font-bold text-emerald-600 hover:underline"
          >
            Lihat Semua Faktur
          </Link>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-2.5 pr-4 font-semibold">Nomor</th>
                <th className="py-2.5 pr-4 font-semibold">Pelanggan</th>
                <th className="py-2.5 pr-4 font-semibold">Jatuh Tempo</th>
                <th className="py-2.5 pr-4 font-semibold">Nominal</th>
                <th className="py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.slice(0, 8).map((inv) => (
                <tr key={inv.id}>
                  <td className="py-3 pr-4 font-semibold text-slate-900">
                    {inv.invoice_number}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="font-medium text-slate-800">
                      {inv.customer?.name}
                    </div>
                    <div className="text-xs text-slate-500">{inv.title}</div>
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-600">
                    {formatDateId(inv.due_date)}
                  </td>
                  <td className="py-3 pr-4 font-bold text-slate-900">
                    {formatRupiah(inv.total_amount)}
                  </td>
                  <td className="py-3">
                    <StatusBadge status={inv.status} />
                  </td>
                </tr>
              ))}
              {invoices.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-xs text-slate-500"
                  >
                    Belum ada faktur. Klik &quot;Buat Faktur Baru&quot; untuk
                    memulai.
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
