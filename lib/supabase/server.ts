import "server-only";

import { createClient } from "@supabase/supabase-js";

/**
 * Server-side client using the Supabase public API key. Reads respect Row Level Security;
 * enable a SELECT policy on `gold_prices_lk` for `anon` (see script/sql).
 */
export function createSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLIC_KEY?.trim();
  if (!url || !publicKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLIC_KEY must be set");
  }
  return createClient(url, publicKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLIC_KEY?.trim(),
  );
}
