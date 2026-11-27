import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/config";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;

  if (token === "demo") {
    return NextResponse.json({
      invoice: {
        id: "demo-invoice-1",
        invoice_number: "INV-20261126-DEMO",
        public_token: "demo",
        title: "Sewa Kamar Kos Eksklusif No. 04 - Desember 2026",
        items: [
          {
            description: "Sewa Kamar AC + Kamar Mandi Dalam",
            quantity: 1,
            unit_price: 1500000,
            subtotal: 1500000,
          },
          {
            description: "Iuran WiFi & Kebersihan Bulanan",
            quantity: 1,
            unit_price: 150000,
            subtotal: 150000,
          },
        ],
        total_amount: 1650000,
        due_date: "2026-12-01",
        status: "UNPAID",
        proof_notes: null,
        proof_uploaded_at: null,
        paid_at: null,
        created_at: "2026-11-26T09:00:00.000Z",
      },
      customerName: "Budi Santoso",
      business: {
        business_name: "Kos Melati Residence",
        business_category: "Kos & Kontrakan",
        logo_url: null,
        bank_info: {
          bank_name: "BCA",
          account_number: "1234567890",
          account_holder: "PT Melati Properti Indonesia",
          payment_notes: "Mohon cantumkan nomor invoice pada berita transfer.",
        },
      },
      proofSignedUrl: null,
    });
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Database server belum dikonfigurasi" },
      { status: 503 }
    );
  }

  const admin = createAdminClient();
  const { data: invoice, error } = await admin
    .from("invoices")
    .select(
      "id, tenant_id, invoice_number, public_token, title, items, total_amount, due_date, status, proof_image_url, proof_notes, proof_uploaded_at, paid_at, created_at, customer:customers(name)"
    )
    .eq("public_token", token)
    .maybeSingle();

  if (error || !invoice) {
    return NextResponse.json(
      { error: "Faktur tidak ditemukan atau tautan sudah kedaluwarsa" },
      { status: 404 }
    );
  }

  // Ambil hanya data publik bisnis (JANGAN pernah select wa_provider_token)
  const { data: business } = await admin
    .from("tenants")
    .select("business_name, business_category, logo_url, bank_info")
    .eq("id", invoice.tenant_id)
    .single();

  let proofSignedUrl: string | null = null;
  if (invoice.proof_image_url) {
    const { data: signed } = await admin.storage
      .from("payment-proofs")
      .createSignedUrl(invoice.proof_image_url, 60 * 15);
    proofSignedUrl = signed?.signedUrl || null;
  }

  const customerObj = invoice.customer as unknown as { name?: string } | null;

  return NextResponse.json({
    invoice: {
      id: invoice.id,
      invoice_number: invoice.invoice_number,
      public_token: invoice.public_token,
      title: invoice.title,
      items: invoice.items,
      total_amount: invoice.total_amount,
      due_date: invoice.due_date,
      status: invoice.status,
      proof_notes: invoice.proof_notes,
      proof_uploaded_at: invoice.proof_uploaded_at,
      paid_at: invoice.paid_at,
      created_at: invoice.created_at,
    },
    customerName: customerObj?.name || "Pelanggan",
    business: business || {
      business_name: "Penyedia Jasa",
      business_category: null,
      logo_url: null,
      bank_info: {},
    },
    proofSignedUrl,
  });
}
