import { createAdminClient } from "@/lib/supabase/admin";
import { decryptSecret } from "@/lib/crypto";
import { getWhatsAppAdapter } from "@/lib/whatsapp/adapter";
import {
  DEFAULT_REMINDER_RULES,
  determineDueTrigger,
  getNextEthicalSendTimeWib,
  getRandomDelayMs,
  getWibDateParts,
  isKillSwitchActive,
  isWithinEthicalWindowWib,
  renderReminderTemplate,
} from "@/lib/reminders/engine";
import { dispatchInvoiceMessage } from "@/lib/reminders/sender";
import { generateDueRecurringInvoices } from "@/lib/reminders/recurring";
import { buildConsolidatedReminderMessage } from "@/lib/reminders/consolidated";
import type {
  Customer,
  Invoice,
  ReminderLog,
  ReminderTriggerType,
  Subject,
  Tenant,
} from "@/types/database";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface WorkerRunSummary {
  recurringGenerated: number;
  overdueUpdated: number;
  queuedProcessed: number;
  queuedSent: number;
  queuedCancelled: number;
  dailyScanned: number;
  dailyConsolidatedGroups: number;
  dailySent: number;
  dailyQueued: number;
  dailySkipped: number;
}

/**
 * Menjalankan satu siklus penjadwalan:
 * 1. Auto-generate tagihan berulang (mingguan/bulanan)
 * 2. Update status UNPAID -> OVERDUE
 * 3. Proses antrean QUEUED pada jam etis 08.00-20.00 WIB
 * 4. Pindai tagihan jatuh tempo (H-3, H-0, H+3) dengan konsolidasi per pembayar (multi-subjek/multi-anak)
 */
export async function runReminderCycle(): Promise<WorkerRunSummary> {
  const admin = createAdminClient();
  const now = new Date();
  const todayWib = getWibDateParts(now).isoDate;
  const minDelay = Number(process.env.WORKER_MIN_DELAY_MS ?? 5000);
  const maxDelay = Number(process.env.WORKER_MAX_DELAY_MS ?? 15000);
  const bypassQuietHours = process.env.WORKER_BYPASS_QUIET_HOURS === "true";

  const summary: WorkerRunSummary = {
    recurringGenerated: 0,
    overdueUpdated: 0,
    queuedProcessed: 0,
    queuedSent: 0,
    queuedCancelled: 0,
    dailyScanned: 0,
    dailyConsolidatedGroups: 0,
    dailySent: 0,
    dailyQueued: 0,
    dailySkipped: 0,
  };

  // 1. Terbitkan tagihan berulang (mingguan/bulanan) yang sudah jatuh tempo
  const recurringRes = await generateDueRecurringInvoices();
  summary.recurringGenerated = recurringRes.generated;

  // 2. Perbarui otomatis status UNPAID yang melewati due_date menjadi OVERDUE
  const { data: overdueRows } = await admin
    .from("invoices")
    .update({ status: "OVERDUE" })
    .eq("status", "UNPAID")
    .lt("due_date", todayWib)
    .select("id");

  summary.overdueUpdated = overdueRows?.length ?? 0;

  // 3. Proses antrean QUEUED yang sudah memasuki jadwal pengiriman (misal tertunda ke 08.00 WIB)
  if (bypassQuietHours || isWithinEthicalWindowWib(now)) {
    const { data: queuedLogs } = await admin
      .from("reminder_logs")
      .select("*")
      .eq("delivery_status", "QUEUED")
      .lte("scheduled_for", now.toISOString())
      .order("created_at", { ascending: true });

    for (const log of (queuedLogs || []) as ReminderLog[]) {
      summary.queuedProcessed++;

      const { data: invData } = await admin
        .from("invoices")
        .select("*, customer:customers(*)")
        .eq("id", log.invoice_id)
        .single();

      const invoice = invData as unknown as
        | (Invoice & { customer: Customer })
        | null;

      if (!invoice || isKillSwitchActive(invoice.status)) {
        await admin
          .from("reminder_logs")
          .update({
            delivery_status: "CANCELLED",
            provider_response: {
              reason: `kill_switch_${invoice?.status || "missing"}`,
            },
          })
          .eq("id", log.id);
        summary.queuedCancelled++;
        continue;
      }

      const { data: tenantData } = await admin
        .from("tenants")
        .select("*")
        .eq("id", invoice.tenant_id)
        .single();
      const tenant = tenantData as unknown as Tenant | null;
      if (!tenant) continue;

      const lookupTrigger = (
        ["ON_CREATE", "H_MINUS_3", "H_ZERO", "H_PLUS_3"].includes(
          log.trigger_type
        )
          ? log.trigger_type
          : "ON_CREATE"
      ) as ReminderTriggerType;

      const { data: rule } = await admin
        .from("reminder_rules")
        .select("message_template, is_active")
        .eq("tenant_id", tenant.id)
        .eq("trigger_type", lookupTrigger)
        .maybeSingle();

      if (rule && !rule.is_active) {
        await admin
          .from("reminder_logs")
          .update({
            delivery_status: "CANCELLED",
            provider_response: { reason: "rule_disabled" },
          })
          .eq("id", log.id);
        summary.queuedCancelled++;
        continue;
      }

      const template =
        rule?.message_template ||
        DEFAULT_REMINDER_RULES.find((r) => r.trigger_type === lookupTrigger)
          ?.message_template ||
        DEFAULT_REMINDER_RULES[0].message_template;

      const appUrl =
        process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
        "http://localhost:3000";

      const message = renderReminderTemplate(template, {
        nama: invoice.customer.name,
        nominal: Number(invoice.total_amount),
        jatuh_tempo: invoice.due_date,
        link_invoice: `${appUrl}/inv/${invoice.public_token}`,
        nama_bisnis: tenant.business_name,
        nomor_invoice: invoice.invoice_number,
        judul_tagihan: invoice.title,
      });

      let plainToken: string | null = null;
      if (tenant.wa_provider_token) {
        try {
          plainToken = decryptSecret(tenant.wa_provider_token);
        } catch {
          plainToken = null;
        }
      }

      const adapter = getWhatsAppAdapter(tenant.wa_provider_type);
      const res = await adapter.sendMessage({
        to: invoice.customer.whatsapp_number,
        message,
        token: plainToken,
        phoneNumberId: tenant.wa_phone_number,
      });

      await admin
        .from("reminder_logs")
        .update({
          delivery_status: res.success ? "SENT" : "FAILED",
          sent_at: res.success ? new Date().toISOString() : null,
          provider_response: {
            provider: res.provider,
            messageId: res.messageId ?? null,
            error: res.error ?? null,
            raw: res.rawResponse,
          },
        })
        .eq("id", log.id);

      if (res.success) {
        summary.queuedSent++;
        await sleep(getRandomDelayMs(minDelay, maxDelay));
      }
    }
  } else {
    const nextWib = getNextEthicalSendTimeWib(now);
    console.info(
      `[Worker] Di luar jam etis 08.00–20.00 WIB. Antrean QUEUED menunggu hingga ${nextWib.toISOString()}`
    );
  }

  // 4. Pindai tagihan aktif (UNPAID / OVERDUE) untuk jadwal H-3, H-0, H+3
  // Kelompokkan berdasarkan (tenant_id + customer_id + trigger) agar 1 pembayar (misal wali dengan >1 anak)
  // cukup menerima 1 pesan WA gabungan yang merangkum seluruh tagihannya!
  const { data: activeInvoices } = await admin
    .from("invoices")
    .select(
      "*, customer:customers(id, name, whatsapp_number), subject:subjects(id, name)"
    )
    .in("status", ["UNPAID", "OVERDUE"]);

  type ActiveInvRow = Invoice & {
    customer: Pick<Customer, "id" | "name" | "whatsapp_number">;
    subject: Pick<Subject, "id" | "name"> | null;
  };

  const groups = new Map<
    string,
    { trigger: ReminderTriggerType; invoices: ActiveInvRow[] }
  >();

  for (const inv of (activeInvoices || []) as unknown as ActiveInvRow[]) {
    summary.dailyScanned++;
    const trigger = determineDueTrigger(inv.due_date, todayWib);
    if (!trigger) {
      summary.dailySkipped++;
      continue;
    }

    const key = `${inv.tenant_id}:${inv.customer_id}:${trigger}`;
    const existing = groups.get(key);
    if (existing) {
      existing.invoices.push(inv);
    } else {
      groups.set(key, { trigger, invoices: [inv] });
    }
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3000";

  for (const group of groups.values()) {
    if (group.invoices.length === 1) {
      const result = await dispatchInvoiceMessage({
        invoiceId: group.invoices[0].id,
        triggerType: group.trigger,
        bypassEthicalWindow: bypassQuietHours,
      });

      if (result.status === "SENT") {
        summary.dailySent++;
        await sleep(getRandomDelayMs(minDelay, maxDelay));
      } else if (result.status === "QUEUED") {
        summary.dailyQueued++;
      } else {
        summary.dailySkipped++;
      }
      continue;
    }

    // Multi-tagihan untuk 1 pembayar: cek idempotensi masing-masing faktur
    const unsentInvoices: ActiveInvRow[] = [];
    for (const inv of group.invoices) {
      const { data: existingLog } = await admin
        .from("reminder_logs")
        .select("id")
        .eq("invoice_id", inv.id)
        .eq("trigger_type", group.trigger)
        .maybeSingle();

      if (!existingLog) {
        unsentInvoices.push(inv);
      } else {
        summary.dailySkipped++;
      }
    }

    if (unsentInvoices.length === 0) continue;

    if (unsentInvoices.length === 1) {
      const result = await dispatchInvoiceMessage({
        invoiceId: unsentInvoices[0].id,
        triggerType: group.trigger,
        bypassEthicalWindow: bypassQuietHours,
      });
      if (result.status === "SENT") {
        summary.dailySent++;
        await sleep(getRandomDelayMs(minDelay, maxDelay));
      } else if (result.status === "QUEUED") {
        summary.dailyQueued++;
      }
      continue;
    }

    // Kirim 1 pesan konsolidasi untuk seluruh subjek/anak milik pembayar ini
    summary.dailyConsolidatedGroups++;
    const first = unsentInvoices[0];
    const { data: tenantData } = await admin
      .from("tenants")
      .select("*")
      .eq("id", first.tenant_id)
      .single();
    const tenant = tenantData as unknown as Tenant | null;
    if (!tenant) continue;

    const { data: rule } = await admin
      .from("reminder_rules")
      .select("is_active")
      .eq("tenant_id", tenant.id)
      .eq("trigger_type", group.trigger)
      .maybeSingle();

    if (rule && !rule.is_active) {
      summary.dailySkipped += unsentInvoices.length;
      continue;
    }

    if (!bypassQuietHours && !isWithinEthicalWindowWib(now)) {
      const nextWib = getNextEthicalSendTimeWib(now);
      for (const inv of unsentInvoices) {
        await admin.from("reminder_logs").insert({
          tenant_id: tenant.id,
          invoice_id: inv.id,
          trigger_type: group.trigger,
          scheduled_for: nextWib.toISOString(),
          delivery_status: "QUEUED",
          provider_response: { reason: "outside_ethical_hours_08_20_wib" },
        });
        summary.dailyQueued++;
      }
      continue;
    }

    const message = buildConsolidatedReminderMessage({
      payerName: first.customer.name,
      businessName: tenant.business_name,
      isIslamicTone: tenant.business_type === "tpa",
      entries: unsentInvoices.map((inv) => ({
        invoiceNumber: inv.invoice_number,
        title: inv.title,
        subjectName: inv.subject?.name,
        amount: Number(inv.total_amount),
        dueDate: inv.due_date,
        linkInvoice: `${appUrl}/inv/${inv.public_token}`,
      })),
    });

    let plainToken: string | null = null;
    if (tenant.wa_provider_token) {
      try {
        plainToken = decryptSecret(tenant.wa_provider_token);
      } catch {
        plainToken = null;
      }
    }

    const adapter = getWhatsAppAdapter(tenant.wa_provider_type);
    const res = await adapter.sendMessage({
      to: first.customer.whatsapp_number,
      message,
      token: plainToken,
      phoneNumberId: tenant.wa_phone_number,
    });

    for (const inv of unsentInvoices) {
      await admin.from("reminder_logs").insert({
        tenant_id: tenant.id,
        invoice_id: inv.id,
        trigger_type: group.trigger,
        scheduled_for: now.toISOString(),
        sent_at: res.success ? new Date().toISOString() : null,
        delivery_status: res.success ? "SENT" : "FAILED",
        provider_response: {
          consolidated: true,
          groupSize: unsentInvoices.length,
          provider: res.provider,
          messageId: res.messageId ?? null,
          error: res.error ?? null,
        },
      });
    }

    if (res.success) {
      summary.dailySent++;
      await sleep(getRandomDelayMs(minDelay, maxDelay));
    }
  }

  return summary;
}
