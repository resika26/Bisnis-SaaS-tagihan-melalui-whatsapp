import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Tenant } from "@/types/database";
import type { User } from "@supabase/supabase-js";

export const TENANT_SAFE_COLUMNS =
  "id, owner_id, business_name, business_type, business_category, ui_terms, custom_field_schema, default_billing_cycle, logo_url, bank_info, wa_provider_type, wa_phone_number, wa_status, subscription_plan, created_at, updated_at";

export async function getAuthenticatedContext(): Promise<{
  configured: boolean;
  user: User | null;
  tenant: Tenant | null;
}> {
  if (!isSupabaseConfigured()) {
    return { configured: false, user: null, tenant: null };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { configured: true, user: null, tenant: null };
  }

  const { data: tenant } = await supabase
    .from("tenants")
    .select(TENANT_SAFE_COLUMNS)
    .eq("owner_id", user.id)
    .maybeSingle();

  return {
    configured: true,
    user,
    tenant: (tenant as Tenant | null) ?? null,
  };
}
