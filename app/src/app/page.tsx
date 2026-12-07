"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Me = { user_id: string; email: string | null; role: string | null };

export default function Home() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const supabase = createClient();

  const { data, error, isPending } = useQuery<Me>({
    queryKey: ["me"],
    queryFn: async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const res = await fetch("/api/me", {
        headers: { Authorization: `Bearer ${session?.access_token ?? ""}` },
      });
      if (!res.ok) throw new Error(`API returned ${res.status}`);
      return res.json();
    },
  });

  async function signOut() {
    await supabase.auth.signOut();
    queryClient.clear();
    router.replace("/login");
  }

  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 p-8 font-sans dark:bg-black">
      <main className="w-full max-w-sm rounded-xl border border-black/10 bg-white p-6 dark:border-white/15 dark:bg-zinc-950">
        <h1 className="text-lg font-semibold tracking-tight text-black dark:text-zinc-50">
          frostai
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Signed in, straight from the API
        </p>
        <p className="mt-4 font-mono text-sm break-all">
          {isPending ? (
            <span className="text-zinc-500 dark:text-zinc-400">checking…</span>
          ) : error ? (
            <span className="text-red-600 dark:text-red-400">
              {error.message}
            </span>
          ) : (
            <span className="text-emerald-600 dark:text-emerald-400">
              {data?.email ?? data?.user_id}
            </span>
          )}
        </p>
        <button
          type="button"
          onClick={signOut}
          className="mt-6 w-full rounded-lg border border-black/10 px-3 py-2 text-sm font-medium text-black transition-colors hover:bg-zinc-50 dark:border-white/15 dark:text-zinc-50 dark:hover:bg-zinc-900"
        >
          Sign out
        </button>
      </main>
    </div>
  );
}
