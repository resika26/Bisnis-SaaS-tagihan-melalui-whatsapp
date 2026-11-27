import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedContext } from "@/lib/auth/tenant";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_REMINDER_RULES } from "@/lib/reminders/engine";

const updateRulesSchema = z.object({
  rules: z.array(
    z.object({
      trigger_type: z.enum(["ON_CREATE", "H_MINUS_3", "H_ZERO", "H_PLUS_3"]),
      message_template: z.string().min(10).max(2000),
      is_active: z.boolean(),
    })
  ),
});

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if (!ctx.user || !ctx.tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createClient();
  const [{ data: rules }, { data: logs }] = await Promise.all([
    supabase
      .from("reminder_rules")
      .select("*")
      .eq("tenant_id", ctx.tenant.id)
      .order("trigger_type"),
    supabase
      .from("reminder_logs")
      .select("*, invoice:invoices(invoice_number, title)")
      .eq("tenant_id", ctx.tenant.id)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  return NextResponse.json({
    rules:
      rules && rules.length > 0
        ? rules
        : DEFAULT_REMINDER_RULES.map((r) => ({
            ...r,
            id: r.trigger_type,
            tenant_id: ctx.tenant!.id,
          })),
    logs: logs || [],
  });
}

export async function PUT(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx.user || !ctx.tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateRulesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Format templat pengingat tidak valid" },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const upsertRows = parsed.data.rules.map((r) => ({
    tenant_id: ctx.tenant!.id,
    trigger_type: r.trigger_type,
    message_template: r.message_template,
    is_active: r.is_active,
  }));

  const { data, error } = await supabase
    .from("reminder_rules")
    .upsert(upsertRows, { onConflict: "tenant_id,trigger_type" })
    .select("*");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ rules: data });
}
