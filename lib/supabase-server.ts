import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Private. Photos leave it only through short-lived signed links. */
export const PHOTO_BUCKET = "report-photos";

/**
 * Database and storage client for server code.
 * Its key skips all access rules, so check the login yourself before you use it
 * in the review route, and filter by status = 'approved' in public routes.
 */
export function createSupabaseServer() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_URL or SUPABASE_SECRET_KEY is not set");
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
