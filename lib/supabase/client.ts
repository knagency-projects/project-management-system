"use client";
import { createBrowserClient } from "@supabase/ssr";

/** Browser-side Supabase client, used only for uploading profile photos straight to storage. */
export function supabaseBrowser() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
}
