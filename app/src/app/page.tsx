"use client";

import { useQuery } from "@tanstack/react-query";

type Health = { status: string };

export default function Home() {
  const { data, error, isPending } = useQuery<Health>({
    queryKey: ["health"],
    queryFn: async () => {
      const res = await fetch("/api/health");
      if (!res.ok) throw new Error(`API returned ${res.status}`);
      return res.json();
    },
  });

  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 p-8 font-sans dark:bg-black">
      <main className="w-full max-w-sm rounded-xl border border-black/10 bg-white p-6 dark:border-white/15 dark:bg-zinc-950">
        <h1 className="text-lg font-semibold tracking-tight text-black dark:text-zinc-50">
          frostai
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Backend health
        </p>
        <p className="mt-4 font-mono text-sm">
          {isPending ? (
            <span className="text-zinc-500 dark:text-zinc-400">checking…</span>
          ) : error ? (
            <span className="text-red-600 dark:text-red-400">
              {error.message}
            </span>
          ) : (
            <span className="text-emerald-600 dark:text-emerald-400">
              {data?.status}
            </span>
          )}
        </p>
      </main>
    </div>
  );
}
