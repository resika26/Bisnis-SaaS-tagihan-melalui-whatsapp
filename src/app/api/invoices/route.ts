import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedContext } from "@/lib/auth/tenant";
import { createClient } from "@/lib/supabase/server";
import { canCreateInvoiceForPlan } from "@/lib/plans";
import { generateInvoiceNumber, generatePublicToken } from "@/lib/utils";
import { dispatchInvoiceMessage } from "@/lib/reminders/sender";

const invoiceItemSchema = z.object({
  description: z.string().min(1, "Nama item wajib diisi").max(200),
  quantity: z.coerce.number().positive("Qty harus > 0"),
  unit_price: z.coerce.number().min(0, "Harga satuan tidak boleh negatif"),
});

const createInvoiceSchema = z.object({
  customer_id: z.string().uuid("Pembayar wajib dipilih"),
  subject_id: z.string().uuid().optional().nullable().or(z.literal("")),
  title: z.string().min(2, "Judul tagihan wajib diisi").max(160),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal jatuh tempo tidak valid"),
  items: z.array(invoiceItemSchema).min(1, "Minimal 1 item tagihan"),
  status: z.enum(["DRAFT", "UNPAID"]).optional().default("UNPAID"),
  send_now: z.boolean().optional().default(true),
});

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if (!ctx.user || !ctx.tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .select(
      "*, customer:customers(id, name, whatsapp_number, email), subject:subjects(id, name)"
    )
    .eq("tenant_id", ctx.tenant.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ invoices: data });
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx.user || !ctx.tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createInvoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data faktur tidak valid" },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);

  const { count: monthlyCount } = await supabase
    .from("invoices")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", ctx.tenant.id)
    .gte("created_at", startOfMonth.toISOString());

  const quota = canCreateInvoiceForPlan(
    ctx.tenant.subscription_plan,
    monthlyCount ?? 0
  );
  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: `Kuota paket ${ctx.tenant.subscription_plan} (${quota.limit} faktur/bulan) telah tercapai. Silakan upgrade paket Anda.`,
      },
      { status: 403 }
    );
  }

  const { data: customer } = await supabase
    .from("customers")
    .select("id")
    .eq("id", parsed.data.customer_id)
    .eq("tenant_id", ctx.tenant.id)
    .maybeSingle();

  if (!customer) {
    return NextResponse.json(
      { error: "Data pembayar tidak ditemukan" },
      { status: 404 }
    );
  }

  const normalizedItems = parsed.data.items.map((item) => ({
    description: item.description.trim(),
    quantity: item.quantity,
    unit_price: item.unit_price,
    subtotal: Number((item.quantity * item.unit_price).toFixed(2)),
  }));

  const totalAmount = normalizedItems.reduce((acc, it) => acc + it.subtotal, 0);

  const { data: invoice, error } = await supabase
    .from("invoices")
    .insert({
      tenant_id: ctx.tenant.id,
      customer_id: parsed.data.customer_id,
      subject_id: parsed.data.subject_id || null,
      invoice_number: generateInvoiceNumber(),
      public_token: generatePublicToken(),
      title: parsed.data.title.trim(),
      items: normalizedItems,
      total_amount: totalAmount,
      due_date: parsed.data.due_date,
      status: parsed.data.status,
    })
    .select(
      "*, customer:customers(id, name, whatsapp_number, email), subject:subjects(id, name)"
    )
    .single();

  if (error || !invoice) {
    return NextResponse.json(
      { error: error?.message || "Gagal membuat faktur" },
      { status: 500 }
    );
  }

  let dispatchResult = null;
  if (parsed.data.status === "UNPAID" && parsed.data.send_now) {
    dispatchResult = await dispatchInvoiceMessage({
      invoiceId: invoice.id,
      triggerType: "ON_CREATE",
    }).catch((err) => ({ status: "FAILED", reason: String(err) }));
  }

  return NextResponse.json(
    { invoice, dispatch: dispatchResult },
    { status: 201 }
  );
}
