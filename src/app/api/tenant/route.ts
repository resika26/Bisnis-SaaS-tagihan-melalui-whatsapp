import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getAuthenticatedContext,
  TENANT_SAFE_COLUMNS,
} from "@/lib/auth/tenant";
import { createAdminClient } from "@/lib/supabase/admin";
import { encryptSecret } from "@/lib/crypto";
import {
  buildInitialRulesFromPreset,
  FALLBACK_PRESETS,
} from "@/lib/presets";
import { normalizeWhatsappNumber } from "@/lib/utils";
import type { BusinessPreset } from "@/types/database";

const tenantSchema = z.object({
  business_name: z.string().min(2, "Nama bisnis minimal 2 karakter").max(120),
  business_type: z
    .enum(["tpa", "kos", "rtrwnet", "wedding", "agency", "general"])
    .optional()
    .default("general"),
  business_category: z.string().max(80).optional(),
  ui_terms: z
    .object({
      payer_label: z.string().max(60).optional(),
      subject_label: z.string().max(60).optional(),
      bill_label: z.string().max(60).optional(),
      due_label: z.string().max(60).optional(),
      cash_label: z.string().max(80).optional(),
    })
    .optional(),
  custom_field_schema: z
    .array(
      z.object({
        key: z.string().min(1).max(40),
        label: z.string().min(1).max(60),
        placeholder: z.string().max(80).optional(),
      })
    )
    .optional(),
  default_billing_cycle: z.enum(["once", "weekly", "monthly"]).optional(),
  apply_preset_defaults: z.boolean().optional().default(false),
  logo_url: z.string().url().optional().nullable().or(z.literal("")),
  bank_info: z
    .object({
      bank_name: z.string().max(80).optional(),
      account_number: z.string().max(60).optional(),
      account_holder: z.string().max(120).optional(),
      qris_image_url: z.string().url().optional().or(z.literal("")),
      payment_notes: z.string().max(300).optional(),
    })
    .optional(),
  wa_provider_type: z
    .enum(["mock", "fonnte", "wablas", "cloud_api"])
    .optional(),
  wa_provider_token: z.string().max(500).optional(),
  wa_phone_number: z.string().max(40).optional().nullable(),
  wa_status: z.enum(["connected", "disconnected"]).optional(),
});

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if (!ctx.configured) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi" },
      { status: 503 }
    );
  }
  if (!ctx.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ tenant: ctx.tenant });
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx.configured) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi" },
      { status: 503 }
    );
  }
  if (!ctx.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = tenantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data tidak valid" },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const admin = createAdminClient();

  // Ambil preset dari DB (atau fallback) agar semua istilah & aturan bersifat data-driven
  const { data: dbPreset } = await admin
    .from("business_presets")
    .select("*")
    .eq("id", input.business_type)
    .maybeSingle();

  const preset: BusinessPreset =
    (dbPreset as BusinessPreset | null) ||
    FALLBACK_PRESETS.find((p) => p.id === input.business_type) ||
    FALLBACK_PRESETS[FALLBACK_PRESETS.length - 1];

  let normalizedPhone = input.wa_phone_number || null;
  if (normalizedPhone && input.wa_provider_type !== "cloud_api") {
    normalizedPhone = normalizeWhatsappNumber(normalizedPhone) || normalizedPhone;
  }

  const isCreating = !ctx.tenant;
  const usePresetDefaults = isCreating || input.apply_preset_defaults;

  const updatePayload: Record<string, unknown> = {
    business_name: input.business_name.trim(),
    business_type: preset.id,
    business_category: input.business_category || preset.name,
    ui_terms: usePresetDefaults
      ? { ...preset.ui_terms, ...(input.ui_terms || {}) }
      : input.ui_terms ?? ctx.tenant?.ui_terms ?? preset.ui_terms,
    custom_field_schema: usePresetDefaults
      ? input.custom_field_schema ?? preset.custom_field_schema
      : input.custom_field_schema ?? ctx.tenant?.custom_field_schema ?? [],
    default_billing_cycle:
      input.default_billing_cycle ||
      (usePresetDefaults
        ? preset.default_billing_cycle
        : ctx.tenant?.default_billing_cycle || "monthly"),
    logo_url: input.logo_url || null,
    bank_info: input.bank_info || {},
    wa_provider_type: input.wa_provider_type || "mock",
    wa_phone_number: normalizedPhone,
    wa_status:
      input.wa_status ||
      (input.wa_provider_type === "mock" || Boolean(input.wa_provider_token)
        ? "connected"
        : ctx.tenant?.wa_status || "disconnected"),
  };

  if (input.wa_provider_token && input.wa_provider_token.trim().length > 0) {
    updatePayload.wa_provider_token = encryptSecret(
      input.wa_provider_token.trim()
    );
  }

  if (isCreating) {
    const { data: created, error } = await admin
      .from("tenants")
      .insert({
        owner_id: ctx.user.id,
        ...updatePayload,
      })
      .select(TENANT_SAFE_COLUMNS)
      .single();

    if (error || !created) {
      return NextResponse.json(
        { error: error?.message || "Gagal membuat profil bisnis" },
        { status: 500 }
      );
    }

    const rulesToInsert = buildInitialRulesFromPreset(preset).map((rule) => ({
      tenant_id: created.id,
      trigger_type: rule.trigger_type,
      message_template: rule.message_template,
      is_active: rule.is_active,
    }));

    await admin.from("reminder_rules").insert(rulesToInsert);

    return NextResponse.json({ tenant: created }, { status: 201 });
  }

  const { data: updated, error } = await admin
    .from("tenants")
    .update(updatePayload)
    .eq("id", ctx.tenant!.id)
    .select(TENANT_SAFE_COLUMNS)
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: error?.message || "Gagal memperbarui profil bisnis" },
      { status: 500 }
    );
  }

  if (input.apply_preset_defaults) {
    const rulesToUpsert = buildInitialRulesFromPreset(preset).map((rule) => ({
      tenant_id: ctx.tenant!.id,
      trigger_type: rule.trigger_type,
      message_template: rule.message_template,
      is_active: rule.is_active,
    }));
    await admin
      .from("reminder_rules")
      .upsert(rulesToUpsert, { onConflict: "tenant_id,trigger_type" });
  }

  return NextResponse.json({ tenant: updated });
}
