import { createAdminClient } from "@/lib/supabase/admin";
import { decryptSecret } from "@/lib/crypto";
import { getWhatsAppAdapter } from "@/lib/whatsapp/adapter";
import {
  DEFAULT_REMINDER_RULES,
  RECEIPT_PAID_TEMPLATE,
  getNextEthicalSendTimeWib,
  isKillSwitchActive,
  isWithinEthicalWindowWib,
  renderReminderTemplate,
} from "./engine";
import type {
  Customer,
  Invoice,
  ReminderTriggerType,
  Tenant,
} from "@/types/database";

export interface DispatchInvoiceMessageOptions {
  invoiceId: string;
  triggerType: string;
  isManual?: boolean;
  isReceipt?: boolean;
  bypassEthicalWindow?: boolean;
}

/**
 * Mengirim atau menjadwalkan pesan WhatsApp untuk suatu faktur dengan:
 * - Kill-switch check (kecuali kwitansi PAID)
 * - Idempotency check via reminder_logs (invoice_id + trigger_type)
 * - Pembatasan jam etis 08.00–20.00 WIB (antrekan jika di luar jam)
 * - Dekripsi token WA tenant hanya di sisi server
 */
export async function dispatchInvoiceMessage(
  options: DispatchInvoiceMessageOptions
): Promise<{
  status: "SENT" | "QUEUED" | "SKIPPED" | "FAILED";
  reason?: string;
}> {
  const admin = createAdminClient();

  const { data: invoiceData, error: invError } = await admin
    .from("invoices")
    .select("*, customer:customers(*)")
    .eq("id", options.invoiceId)
    .single();

  if (invError || !invoiceData) {
    return { status: "FAILED", reason: "Faktur tidak ditemukan" };
  }

  const invoice = invoiceData as unknown as Invoice & { customer: Customer };
  const { data: tenantData, error: tenantError } = await admin
    .from("tenants")
    .select("*")
    .eq("id", invoice.tenant_id)
    .single();

  if (tenantError || !tenantData) {
    return { status: "FAILED", reason: "Tenant tidak ditemukan" };
  }

  const tenant = tenantData as unknown as Tenant;

  // Kill-switch check untuk pengingat tagihan (bukan kwitansi lunas)
  if (!options.isReceipt && isKillSwitchActive(invoice.status)) {
    return {
      status: "SKIPPED",
      reason: `Kill-switch aktif karena status faktur ${invoice.status}`,
    };
  }

  // Idempotensi: cek apakah trigger yang sama sudah tercatat (untuk non-manual)
  const effectiveTrigger = options.isManual
    ? `MANUAL_${Date.now()}`
    : options.triggerType;

  if (!options.isManual) {
    const { data: existingLog } = await admin
      .from("reminder_logs")
      .select("id, delivery_status")
      .eq("invoice_id", invoice.id)
      .eq("trigger_type", effectiveTrigger)
      .maybeSingle();

    if (existingLog) {
      return {
        status: "SKIPPED",
        reason: `Idempotensi: trigger ${effectiveTrigger} sudah tercatat (${existingLog.delivery_status})`,
      };
    }
  }

  // Siapkan pesan dari templat tenant atau default
  let template = RECEIPT_PAID_TEMPLATE;
  if (!options.isReceipt) {
    const lookupTrigger = (
      ["ON_CREATE", "H_MINUS_3", "H_ZERO", "H_PLUS_3"].includes(
        options.triggerType
      )
        ? options.triggerType
        : "ON_CREATE"
    ) as ReminderTriggerType;

    const { data: rule } = await admin
      .from("reminder_rules")
      .select("message_template, is_active")
      .eq("tenant_id", tenant.id)
      .eq("trigger_type", lookupTrigger)
      .maybeSingle();

    if (rule && !rule.is_active && !options.isManual) {
      return {
        status: "SKIPPED",
        reason: `Aturan pengingat ${lookupTrigger} dinonaktifkan oleh tenant`,
      };
    }

    template =
      rule?.message_template ||
      DEFAULT_REMINDER_RULES.find((r) => r.trigger_type === lookupTrigger)
        ?.message_template ||
      DEFAULT_REMINDER_RULES[0].message_template;
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3000";
  const linkInvoice = `${appUrl}/inv/${invoice.public_token}`;

  const message = renderReminderTemplate(template, {
    nama: invoice.customer.name,
    nominal: Number(invoice.total_amount),
    jatuh_tempo: invoice.due_date,
    link_invoice: linkInvoice,
    nama_bisnis: tenant.business_name,
    nomor_invoice: invoice.invoice_number,
    judul_tagihan: invoice.title,
  });

  const now = new Date();
  const bypassWindow =
    options.bypassEthicalWindow ||
    process.env.WORKER_BYPASS_QUIET_HOURS === "true";

  // Cek jam etis 08.00–20.00 WIB
  if (!bypassWindow && !isWithinEthicalWindowWib(now)) {
    const nextEthical = getNextEthicalSendTimeWib(now);
    const { error: queueErr } = await admin.from("reminder_logs").insert({
      tenant_id: tenant.id,
      invoice_id: invoice.id,
      trigger_type: effectiveTrigger,
      scheduled_for: nextEthical.toISOString(),
      delivery_status: "QUEUED",
      provider_response: {
        reason: "outside_ethical_hours_08_20_wib",
        deferred_until: nextEthical.toISOString(),
      },
    });

    if (queueErr) {
      return { status: "FAILED", reason: queueErr.message };
    }
    return {
      status: "QUEUED",
      reason: `Dijadwalkan ke 08.00 WIB (${nextEthical.toISOString()})`,
    };
  }

  // Dekripsi token WhatsApp tenant jika tersedia
  let plainToken: string | null = null;
  if (tenant.wa_provider_token) {
    try {
      plainToken = decryptSecret(tenant.wa_provider_token);
    } catch {
      plainToken = null;
    }
  }

  const adapter = getWhatsAppAdapter(tenant.wa_provider_type);
  const result = await adapter.sendMessage({
    to: invoice.customer.whatsapp_number,
    message,
    token: plainToken,
    phoneNumberId: tenant.wa_phone_number,
  });

  const { error: logError } = await admin.from("reminder_logs").insert({
    tenant_id: tenant.id,
    invoice_id: invoice.id,
    trigger_type: effectiveTrigger,
    scheduled_for: now.toISOString(),
    sent_at: result.success ? new Date().toISOString() : null,
    delivery_status: result.success ? "SENT" : "FAILED",
    provider_response: {
      provider: result.provider,
      messageId: result.messageId ?? null,
      error: result.error ?? null,
      raw: result.rawResponse,
    },
  });

  if (logError) {
    return { status: "FAILED", reason: logError.message };
  }

  return {
    status: result.success ? "SENT" : "FAILED",
    reason: result.error,
  };
}
