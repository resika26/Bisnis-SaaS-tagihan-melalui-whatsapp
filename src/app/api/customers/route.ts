import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedContext } from "@/lib/auth/tenant";
import { createClient } from "@/lib/supabase/server";
import { normalizeWhatsappNumber, parseCustomersCsv } from "@/lib/utils";

const singleCustomerSchema = z.object({
  name: z.string().min(1, "Nama pembayar wajib diisi").max(120),
  whatsapp_number: z.string().min(8, "Nomor WhatsApp wajib diisi"),
  email: z.string().email("Format email tidak valid").optional().or(z.literal("")),
  notes: z.string().max(500).optional().or(z.literal("")),
  custom_fields: z.record(z.string()).optional().default({}),
  initial_subject_name: z.string().max(120).optional().or(z.literal("")),
  lawful_basis_confirmed: z.literal(true, {
    errorMap: () => ({
      message:
        "Sesuai UU PDP, konfirmasi hubungan transaksi sah wajib dicentang",
    }),
  }),
});

const bulkCsvSchema = z.object({
  csv: z.string().min(3),
  lawful_basis_confirmed: z.literal(true),
});

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if (!ctx.user || !ctx.tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .select("*, subjects(*)")
    .eq("tenant_id", ctx.tenant.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ customers: data });
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx.user || !ctx.tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const supabase = await createClient();

  if (body && typeof body.csv === "string") {
    const parsedBulk = bulkCsvSchema.safeParse(body);
    if (!parsedBulk.success) {
      return NextResponse.json(
        { error: "Konfirmasi UU PDP dan isi CSV wajib valid" },
        { status: 400 }
      );
    }

    const rows = parseCustomersCsv(parsedBulk.data.csv);
    const validRows = rows.filter((r) => !r.error);
    const errors = rows.filter((r) => Boolean(r.error));

    if (validRows.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada baris CSV yang valid", errors },
        { status: 400 }
      );
    }

    const insertPayload = validRows.map((r) => ({
      tenant_id: ctx.tenant!.id,
      name: r.name,
      whatsapp_number: r.whatsapp_number,
      email: r.email || null,
      notes: r.notes || null,
      custom_fields: {},
      lawful_basis_confirmed: true,
    }));

    const { data: inserted, error } = await supabase
      .from("customers")
      .insert(insertPayload)
      .select("*, subjects(*)");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        customers: inserted,
        importedCount: inserted?.length ?? 0,
        skippedErrors: errors,
      },
      { status: 201 }
    );
  }

  const parsed = singleCustomerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data tidak valid" },
      { status: 400 }
    );
  }

  const normalizedWa = normalizeWhatsappNumber(parsed.data.whatsapp_number);
  if (!normalizedWa) {
    return NextResponse.json(
      {
        error:
          "Format nomor WhatsApp tidak valid. Gunakan format Indonesia (contoh: 081234567890 atau 6281234567890)",
      },
      { status: 400 }
    );
  }

  const { data: created, error } = await supabase
    .from("customers")
    .insert({
      tenant_id: ctx.tenant.id,
      name: parsed.data.name.trim(),
      whatsapp_number: normalizedWa,
      email: parsed.data.email || null,
      notes: parsed.data.notes || null,
      custom_fields: parsed.data.custom_fields || {},
      lawful_basis_confirmed: true,
    })
    .select("*")
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: error?.message || "Gagal menyimpan data" },
      { status: 500 }
    );
  }

  // Jika user langsung mengisi subjek pertama (misal nama anak/murid atau nomor kamar)
  if (parsed.data.initial_subject_name?.trim()) {
    await supabase.from("subjects").insert({
      tenant_id: ctx.tenant.id,
      customer_id: created.id,
      name: parsed.data.initial_subject_name.trim(),
      custom_fields: {},
      is_active: true,
    });
  }

  return NextResponse.json({ customer: created }, { status: 201 });
}
