import { createBrowserClient } from "@supabase/ssr";

// createBrowserClient is a singleton by default, so calling this per component
// hands back the same client rather than a new one each render.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
