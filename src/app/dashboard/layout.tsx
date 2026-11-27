import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthenticatedContext } from "@/lib/auth/tenant";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getAuthenticatedContext();

  if (!ctx.configured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="max-w-lg rounded-2xl border border-amber-200 bg-white p-8 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">
            Konfigurasi Supabase Diperlukan
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Aplikasi SaaS membutuhkan koneksi Supabase (PostgreSQL, Auth, &amp;
            Storage). Salin <code>.env.example</code> menjadi{" "}
            <code>.env.local</code>, jalankan file migrasi{" "}
            <code>supabase/migrations/001_initial_schema.sql</code> di SQL
            Editor Supabase Anda, lalu restart server.
          </p>
          <div className="mt-5 flex gap-3">
            <Link
              href="/"
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
            >
              Ke Beranda
            </Link>
            <Link
              href="/inv/demo"
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
            >
              Lihat Demo Faktur Publik
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!ctx.user) {
    redirect("/login");
  }

  if (!ctx.tenant) {
    redirect("/onboarding");
  }

  return (
    <DashboardShell tenant={ctx.tenant} userEmail={ctx.user.email || ""}>
      {children}
    </DashboardShell>
  );
}
