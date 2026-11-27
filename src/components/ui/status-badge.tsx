import type { InvoiceStatus } from "@/types/database";
import { cn } from "@/lib/utils";

const STATUS_MAP: Record<
  InvoiceStatus,
  { label: string; className: string }
> = {
  DRAFT: {
    label: "Draf",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
  UNPAID: {
    label: "Belum Dibayar",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  PENDING_VERIFICATION: {
    label: "Menunggu Verifikasi",
    className: "bg-sky-50 text-sky-700 border-sky-200",
  },
  PAID: {
    label: "Lunas",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  OVERDUE: {
    label: "Jatuh Tempo",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
  CANCELLED: {
    label: "Dibatalkan",
    className: "bg-zinc-100 text-zinc-500 border-zinc-200",
  },
};

export function StatusBadge({ status }: { status: InvoiceStatus }) {
  const cfg = STATUS_MAP[status] || STATUS_MAP.UNPAID;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        cfg.className
      )}
    >
      {cfg.label}
    </span>
  );
}
