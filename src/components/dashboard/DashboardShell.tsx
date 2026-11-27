"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Settings,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Tenant } from "@/types/database";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Ringkasan", icon: LayoutDashboard },
  { href: "/dashboard/invoices", label: "Faktur & Tagihan", icon: FileText },
  { href: "/dashboard/customers", label: "Pelanggan", icon: Users },
  { href: "/dashboard/reminders", label: "Pengingat WA", icon: Bell },
  { href: "/dashboard/settings", label: "Pengaturan & WA", icon: Settings },
];

export function DashboardShell({
  tenant,
  userEmail,
  children,
}: {
  tenant: Tenant;
  userEmail: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white p-5 lg:flex">
        <div>
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <MessageSquareText className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-extrabold text-slate-900">
                Tagih<span className="text-emerald-600">WA</span>
              </span>
              <p className="text-[11px] font-medium text-slate-500 uppercase">
                Paket {tenant.subscription_plan}
              </p>
            </div>
          </Link>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="truncate text-xs font-bold text-slate-900">
              {tenant.business_name}
            </p>
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  tenant.wa_status === "connected"
                    ? "bg-emerald-500"
                    : "bg-amber-500"
                )}
              />
              <span className="text-slate-600">
                WA:{" "}
                {tenant.wa_status === "connected"
                  ? `Terhubung (${tenant.wa_provider_type})`
                  : "Belum terhubung"}
              </span>
            </div>
          </div>

          <nav className="mt-6 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                    active
                      ? "bg-emerald-50 text-emerald-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-slate-200 pt-4">
          <p className="truncate px-2 text-xs text-slate-500">{userEmail}</p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-2 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
          >
            <LogOut className="h-4 w-4" />
            Keluar Akun
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <MessageSquareText className="h-4 w-4" />
          </div>
          <span className="text-sm font-extrabold text-slate-900">
            {tenant.business_name}
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="rounded-lg border border-slate-200 p-2 text-slate-700"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold",
                    active
                      ? "bg-emerald-50 text-emerald-700"
                      : "text-slate-600"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-600"
            >
              <LogOut className="h-4 w-4" />
              Keluar
            </button>
          </nav>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
