import { createClient } from "@supabase/supabase-js";

/**
 * Supabase Admin Client (Service Role) - HANYA digunakan di server / API routes / worker.
 * Bypass RLS untuk operasi latar belakang worker, enkripsi token, dan portal publik /inv/[token].
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL atau SUPABASE_SERVICE_ROLE_KEY belum diatur."
    );
  }

  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
