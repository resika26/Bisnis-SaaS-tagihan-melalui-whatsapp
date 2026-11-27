import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedContext } from "@/lib/auth/tenant";
import { createClient } from "@/lib/supabase/server";

const createRecurringSchema = z.object({
  customer_id: z.string().uuid("Pembayar wajib dipilih"),
  subject_id: z.string().uuid().optional().nullable(),
  title: z.string().min(2, "Judul tagihan rutin wajib diisi").max(160),
  amount: z.coerce.number().positive("Nominal tagihan harus > 0"),
  cycle: z.enum(["once", "weekly", "monthly"]),
  next_due_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal jatuh tempo tidak valid"),
  auto_send_wa: z.boolean().optional().default(true),
});

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if (!ctx.user || !ctx.tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recurring_schedules")
    .select(
      "*, customer:customers(id, name, whatsapp_number), subject:subjects(id, name)"
    )
    .eq("tenant_id", ctx.tenant.id)
    .order("next_due_date", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ schedules: data || [] });
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx.user || !ctx.tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createRecurringSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data jadwal tidak valid" },
      { status: 400 }
    );
  }

  const items = [
    {
      description: parsed.data.title.trim(),
      quantity: 1,
      unit_price: parsed.data.amount,
      subtotal: parsed.data.amount,
    },
  ];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recurring_schedules")
    .insert({
      tenant_id: ctx.tenant.id,
      customer_id: parsed.data.customer_id,
      subject_id: parsed.data.subject_id || null,
      title: parsed.data.title.trim(),
      items,
      total_amount: parsed.data.amount,
      cycle: parsed.data.cycle,
      next_due_date: parsed.data.next_due_date,
      auto_send_wa: parsed.data.auto_send_wa,
      is_active: true,
    })
    .select(
      "*, customer:customers(id, name, whatsapp_number), subject:subjects(id, name)"
    )
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ schedule: data }, { status: 201 });
}

export async function DELETE(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx.user || !ctx.tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "ID jadwal diperlukan" }, { status: 400 });
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("recurring_schedules")
    .delete()
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
