import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      connected: false,
      configured: false,
      message:
        "Variabel NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY belum diisi di .env.local.",
    });
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("business_presets")
      .select("id")
      .limit(1);

    if (error) {
      return NextResponse.json({
        connected: false,
        configured: true,
        message: `Terkoneksi ke proyek Supabase, tetapi tabel belum siap (${error.message}). Jalankan supabase/migrations/001_initial_schema.sql di SQL Editor.`,
      });
    }

    return NextResponse.json({
      connected: true,
      configured: true,
      presetCount: data?.length ?? 0,
      message: "Terhubung ke Supabase & skema database siap!",
    });
  } catch (err) {
    return NextResponse.json({
      connected: false,
      configured: true,
      message: String(err),
    });
  }
}
