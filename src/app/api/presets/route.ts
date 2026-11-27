import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { FALLBACK_PRESETS } from "@/lib/presets";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ presets: FALLBACK_PRESETS, source: "fallback" });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("business_presets")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error || !data || data.length === 0) {
    return NextResponse.json({ presets: FALLBACK_PRESETS, source: "fallback" });
  }

  return NextResponse.json({ presets: data, source: "supabase" });
}
