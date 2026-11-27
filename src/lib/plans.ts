import type { SubscriptionPlan } from "@/types/database";

export interface PlanDefinition {
  id: SubscriptionPlan;
  name: string;
  priceLabel: string;
  priceMonthly: number;
  monthlyInvoiceLimit: number | null; // null = unlimited
  description: string;
  features: string[];
}

export const SUBSCRIPTION_PLANS: Record<SubscriptionPlan, PlanDefinition> = {
  free: {
    id: "free",
    name: "Starter (Gratis)",
    priceLabel: "Rp 0",
    priceMonthly: 0,
    monthlyInvoiceLimit: 10,
    description: "Cocok untuk validasi & uji coba pemilik usaha pemula.",
    features: [
      "Maksimal 10 faktur / bulan",
      "Pengingat otomatis H-3, H-0, H+3",
      "Halaman faktur & unggah bukti bayar publik",
      "Isolasi data Multi-Tenant aman",
    ],
  },
  business: {
    id: "business",
    name: "Bisnis",
    priceLabel: "Rp 89.000",
    priceMonthly: 89000,
    monthlyInvoiceLimit: 300,
    description: "Untuk kos-kosan, RT/RW Net, kursus, & vendor aktif.",
    features: [
      "Hingga 300 faktur / bulan",
      "Kustomisasi penuh templat pesan WA",
      "Logo bisnis & QRIS sendiri di invoice",
      "Impor data pelanggan via CSV",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro / Agensi",
    priceLabel: "Rp 199.000",
    priceMonthly: 199000,
    monthlyInvoiceLimit: null,
    description: "Untuk agensi, pengelola properti besar, & multi-layanan.",
    features: [
      "Faktur tanpa batas (Unlimited)",
      "Koneksi WhatsApp Cloud API / Gateway",
      "Prioritas antrean pengiriman worker",
      "Ekspor laporan keuangan & dukungan prioritas",
    ],
  },
};

export function canCreateInvoiceForPlan(
  plan: SubscriptionPlan,
  currentMonthCount: number
): { allowed: boolean; limit: number | null } {
  const def = SUBSCRIPTION_PLANS[plan] || SUBSCRIPTION_PLANS.free;
  if (def.monthlyInvoiceLimit === null) {
    return { allowed: true, limit: null };
  }
  return {
    allowed: currentMonthCount < def.monthlyInvoiceLimit,
    limit: def.monthlyInvoiceLimit,
  };
}
