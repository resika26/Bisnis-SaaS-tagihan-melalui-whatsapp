import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedContext } from "@/lib/auth/tenant";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { dispatchInvoiceMessage } from "@/lib/reminders/sender";
import { getWibDateParts } from "@/lib/reminders/engine";

const actionSchema = z.object({
  action: z.enum([
    "approve_paid",
    "mark_paid_cash",
    "reject_proof",
    "cancel",
    "publish_unpaid",
    "resend_reminder",
  ]),
  send_receipt: z.boolean().optional().default(true),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthenticatedContext();
  if (!ctx.user || !ctx.tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const supabase = await createClient();
  const { data: invoice, error } = await supabase
    .from("invoices")
    .select("*, customer:customers(*), subject:subjects(id, name)")
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id)
    .single();

  if (error || !invoice) {
    return NextResponse.json(
      { error: "Faktur tidak ditemukan" },
      { status: 404 }
    );
  }

  let proofSignedUrl: string | null = null;
  if (invoice.proof_image_url) {
    const admin = createAdminClient();
    const { data: signed } = await admin.storage
      .from("payment-proofs")
      .createSignedUrl(invoice.proof_image_url, 60 * 15);
    proofSignedUrl = signed?.signedUrl || null;
  }

  const { data: logs } = await supabase
    .from("reminder_logs")
    .select("*")
    .eq("invoice_id", id)
    .eq("tenant_id", ctx.tenant.id)
    .order("created_at", { ascending: false });

  return NextResponse.json({
    invoice,
    proofSignedUrl,
    logs: logs || [],
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthenticatedContext();
  if (!ctx.user || !ctx.tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Aksi tidak valid" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: invoice, error: findErr } = await supabase
    .from("invoices")
    .select("*")
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id)
    .single();

  if (findErr || !invoice) {
    return NextResponse.json(
      { error: "Faktur tidak ditemukan" },
      { status: 404 }
    );
  }

  const { action, send_receipt } = parsed.data;

  if (action === "approve_paid" || action === "mark_paid_cash") {
    const method = action === "mark_paid_cash" ? "cash" : "transfer";
    const { data: updated, error } = await supabase
      .from("invoices")
      .update({
        status: "PAID",
        payment_method: method,
        paid_at: new Date().toISOString(),
        proof_notes:
          action === "mark_paid_cash"
            ? "Dibayar tunai langsung kepada pengurus/admin."
            : invoice.proof_notes,
      })
      .eq("id", id)
      .eq("tenant_id", ctx.tenant.id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const receiptDispatch = send_receipt
      ? await dispatchInvoiceMessage({
          invoiceId: id,
          triggerType: "RECEIPT_PAID",
          isReceipt: true,
          bypassEthicalWindow: true,
        }).catch((err) => ({ status: "FAILED", reason: String(err) }))
      : { status: "SKIPPED", reason: "Kwitansi dinonaktifkan" };

    return NextResponse.json({ invoice: updated, dispatch: receiptDispatch });
  }

  if (action === "reject_proof") {
    const todayWib = getWibDateParts().isoDate;
    const nextStatus = invoice.due_date < todayWib ? "OVERDUE" : "UNPAID";
    const { data: updated, error } = await supabase
      .from("invoices")
      .update({
        status: nextStatus,
        proof_image_url: null,
        proof_uploaded_at: null,
        proof_notes: "Bukti transfer ditolak oleh admin, silakan unggah ulang.",
      })
      .eq("id", id)
      .eq("tenant_id", ctx.tenant.id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ invoice: updated });
  }

  if (action === "cancel") {
    const { data: updated, error } = await supabase
      .from("invoices")
      .update({ status: "CANCELLED" })
      .eq("id", id)
      .eq("tenant_id", ctx.tenant.id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ invoice: updated });
  }

  if (action === "publish_unpaid") {
    const { data: updated, error } = await supabase
      .from("invoices")
      .update({ status: "UNPAID" })
      .eq("id", id)
      .eq("tenant_id", ctx.tenant.id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const dispatch = await dispatchInvoiceMessage({
      invoiceId: id,
      triggerType: "ON_CREATE",
    }).catch((err) => ({ status: "FAILED", reason: String(err) }));

    return NextResponse.json({ invoice: updated, dispatch });
  }

  const dispatch = await dispatchInvoiceMessage({
    invoiceId: id,
    triggerType: "ON_CREATE",
    isManual: true,
    bypassEthicalWindow: true,
  });

  return NextResponse.json({ invoice, dispatch });
}
