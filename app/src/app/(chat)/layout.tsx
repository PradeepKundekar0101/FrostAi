"use client";

import { useQueryClient } from "@tanstack/react-query";
import { LibraryBig, LogOut, Settings, SquarePen } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense } from "react";
import { ConversationList, NavLink } from "@/components/conversation-list";
import { ThemeToggle } from "@/components/theme-toggle";
import { Separator } from "@/components/ui/separator";
import { createClient } from "@/lib/supabase/client";

export default function ChatLayout({ children }: LayoutProps<"/">) {
  const router = useRouter();
  const queryClient = useQueryClient();

  async function signOut() {
    await createClient().auth.signOut();
    queryClient.clear();
    router.replace("/login");
  }

  return (
    <div className="flex flex-1 overflow-hidden font-sans">
      <aside className="flex w-48 shrink-0 flex-col border-r border-black/10 bg-zinc-50 md:w-64 dark:border-white/15 dark:bg-zinc-950">
        <div className="p-3">
          <Link
            href="/"
            className="flex items-center justify-center gap-2 rounded-lg border border-black/10 bg-white px-3 py-2 text-center text-sm font-medium text-black transition-colors hover:bg-zinc-100 dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-50 dark:hover:bg-zinc-800"
          >
            <SquarePen aria-hidden className="size-4 shrink-0" />
            New chat
          </Link>
        </div>

        <nav className="px-2">
          {/* The active link needs the URL, which a prerender does not have. */}
          <Suspense fallback={null}>
            <NavLink
              href="/library"
              icon={<LibraryBig aria-hidden className="size-4 shrink-0" />}
            >
              Library
            </NavLink>
            <NavLink
              href="/settings"
              icon={<Settings aria-hidden className="size-4 shrink-0" />}
            >
              Settings
            </NavLink>
          </Suspense>
        </nav>

        <Separator className="my-2" />

        <nav className="flex-1 overflow-y-auto px-2 pb-2">
          <Suspense fallback={null}>
            <ConversationList />
          </Suspense>
        </nav>

        <ThemeToggle className="mx-3 mt-3 flex items-center justify-center gap-2 rounded-lg border border-black/10 px-3 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 dark:border-white/15 dark:text-zinc-400 dark:hover:bg-zinc-900" />

        <button
          type="button"
          onClick={signOut}
          className="m-3 flex items-center justify-center gap-2 rounded-lg border border-black/10 px-3 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 dark:border-white/15 dark:text-zinc-400 dark:hover:bg-zinc-900"
        >
          <LogOut aria-hidden className="size-4 shrink-0" />
          Sign out
        </button>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col bg-white dark:bg-black">
        {children}
      </main>
    </div>
  );
}
