import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/config";

const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
]);
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;

  if (token === "demo") {
    return NextResponse.json({
      demo: true,
      status: "PENDING_VERIFICATION",
      message:
        "Mode Demo: Bukti transfer berhasil disimulasikan. Status berubah menjadi Menunggu Verifikasi dan pengingat WA otomatis dihentikan.",
    });
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Database server belum dikonfigurasi" },
      { status: 503 }
    );
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json(
      { error: "Format unggahan tidak valid" },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  const notes = String(formData.get("notes") || "").slice(0, 300);

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "File bukti pembayaran wajib dilampirkan" },
      { status: 400 }
    );
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Format file harus PNG, JPG, WEBP, atau PDF" },
      { status: 400 }
    );
  }

  if (file.size > MAX_SIZE_BYTES) {
    return NextResponse.json(
      { error: "Ukuran file maksimal 5 MB" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: invoice, error: findErr } = await admin
    .from("invoices")
    .select("id, tenant_id, status")
    .eq("public_token", token)
    .maybeSingle();

  if (findErr || !invoice) {
    return NextResponse.json(
      { error: "Faktur tidak ditemukan" },
      { status: 404 }
    );
  }

  if (invoice.status === "PAID" || invoice.status === "CANCELLED") {
    return NextResponse.json(
      { error: `Faktur sudah berstatus ${invoice.status}` },
      { status: 400 }
    );
  }

  const ext =
    file.type === "application/pdf"
      ? "pdf"
      : file.type === "image/png"
      ? "png"
      : file.type === "image/webp"
      ? "webp"
      : "jpg";
  const storagePath = `${invoice.tenant_id}/${invoice.id}/proof-${Date.now()}.${ext}`;
  const buffer = await file.arrayBuffer();

  const { error: uploadErr } = await admin.storage
    .from("payment-proofs")
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: true,
    });

  if (uploadErr) {
    return NextResponse.json(
      { error: `Gagal mengunggah file: ${uploadErr.message}` },
      { status: 500 }
    );
  }

  // Update status menjadi PENDING_VERIFICATION (memicu Kill-Switch DB trigger)
  const { error: updateErr } = await admin
    .from("invoices")
    .update({
      status: "PENDING_VERIFICATION",
      proof_image_url: storagePath,
      proof_notes: notes || null,
      proof_uploaded_at: new Date().toISOString(),
    })
    .eq("id", invoice.id);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  // Eksplisit hentikan antrean pengingat yang masih QUEUED (defense-in-depth bersama DB trigger)
  await admin
    .from("reminder_logs")
    .update({
      delivery_status: "CANCELLED",
      provider_response: { reason: "kill_switch_proof_uploaded" },
    })
    .eq("invoice_id", invoice.id)
    .eq("delivery_status", "QUEUED");

  return NextResponse.json({
    status: "PENDING_VERIFICATION",
    message:
      "Bukti transfer berhasil diunggah! Admin akan memverifikasi pembayaran Anda.",
  });
}
