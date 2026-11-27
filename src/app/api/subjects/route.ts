import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedContext } from "@/lib/auth/tenant";
import { createClient } from "@/lib/supabase/server";

const createSubjectSchema = z.object({
  customer_id: z.string().uuid("Pembayar wajib dipilih"),
  name: z.string().min(1, "Nama subjek wajib diisi").max(120),
  custom_fields: z.record(z.string()).optional().default({}),
});

export async function GET(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx.user || !ctx.tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const customerId = url.searchParams.get("customer_id");

  const supabase = await createClient();
  let query = supabase
    .from("subjects")
    .select("*")
    .eq("tenant_id", ctx.tenant.id)
    .order("created_at", { ascending: true });

  if (customerId) {
    query = query.eq("customer_id", customerId);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ subjects: data || [] });
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx.user || !ctx.tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createSubjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data subjek tidak valid" },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subjects")
    .insert({
      tenant_id: ctx.tenant.id,
      customer_id: parsed.data.customer_id,
      name: parsed.data.name.trim(),
      custom_fields: parsed.data.custom_fields,
      is_active: true,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ subject: data }, { status: 201 });
}
