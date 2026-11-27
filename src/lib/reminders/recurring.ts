import { createAdminClient } from "@/lib/supabase/admin";
import { canCreateInvoiceForPlan } from "@/lib/plans";
import { advanceDueDate } from "@/lib/presets";
import { getWibDateParts } from "./engine";
import { dispatchInvoiceMessage } from "./sender";
import { generateInvoiceNumber, generatePublicToken } from "@/lib/utils";
import type { RecurringSchedule, SubscriptionPlan } from "@/types/database";

/**
 * Menerbitkan faktur otomatis dari jadwal berulang (mingguan/bulanan) yang sudah jatuh tempo/siap terbit.
 */
export async function generateDueRecurringInvoices(options?: {
  tenantId?: string;
}): Promise<{ generated: number; skippedQuota: number }> {
  const admin = createAdminClient();
  const todayWib = getWibDateParts().isoDate;

  let query = admin
    .from("recurring_schedules")
    .select("*")
    .eq("is_active", true)
    .lte("next_due_date", todayWib);

  if (options?.tenantId) {
    query = query.eq("tenant_id", options.tenantId);
  }

  const { data: schedules } = await query;
  let generated = 0;
  let skippedQuota = 0;

  for (const sched of (schedules || []) as RecurringSchedule[]) {
    const { data: tenant } = await admin
      .from("tenants")
      .select("id, subscription_plan")
      .eq("id", sched.tenant_id)
      .single();

    if (!tenant) continue;

    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);

    const { count: monthlyCount } = await admin
      .from("invoices")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenant.id)
      .gte("created_at", startOfMonth.toISOString());

    const quota = canCreateInvoiceForPlan(
      tenant.subscription_plan as SubscriptionPlan,
      monthlyCount ?? 0
    );

    if (!quota.allowed) {
      skippedQuota++;
      continue;
    }

    const { data: invoice, error: invErr } = await admin
      .from("invoices")
      .insert({
        tenant_id: sched.tenant_id,
        customer_id: sched.customer_id,
        subject_id: sched.subject_id,
        recurring_schedule_id: sched.id,
        invoice_number: generateInvoiceNumber(),
        public_token: generatePublicToken(),
        title: sched.title,
        items: sched.items,
        total_amount: sched.total_amount,
        due_date: sched.next_due_date,
        status: "UNPAID",
      })
      .select("id")
      .single();

    if (invErr || !invoice) continue;

    generated++;

    // Majukan next_due_date untuk siklus berikutnya (atau nonaktifkan jika 'once')
    if (sched.cycle === "once") {
      await admin
        .from("recurring_schedules")
        .update({
          is_active: false,
          last_generated_at: new Date().toISOString(),
        })
        .eq("id", sched.id);
    } else {
      const nextDue = advanceDueDate(sched.next_due_date, sched.cycle);
      await admin
        .from("recurring_schedules")
        .update({
          next_due_date: nextDue,
          last_generated_at: new Date().toISOString(),
        })
        .eq("id", sched.id);
    }

    if (sched.auto_send_wa) {
      await dispatchInvoiceMessage({
        invoiceId: invoice.id,
        triggerType: "ON_CREATE",
      }).catch(() => null);
    }
  }

  return { generated, skippedQuota };
}
