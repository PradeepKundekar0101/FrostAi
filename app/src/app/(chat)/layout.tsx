"use client";

import { useQueryClient } from "@tanstack/react-query";
import { LibraryBig, LogOut, Settings, SquarePen } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense } from "react";
import { Wordmark } from "@/components/brand";
import { ConversationList, NavLink } from "@/components/conversation-list";
import { ThemeToggle } from "@/components/theme-toggle";
import { createClient } from "@/lib/supabase/client";

export default function ChatLayout({ children }: LayoutProps<"/">) {
  const router = useRouter();
  const queryClient = useQueryClient();

  async function signOut() {
    await createClient().auth.signOut();
    queryClient.clear();
    router.replace("/login");
  }

  const quiet =
    "flex items-center gap-2.5 rounded-chip px-3 py-2 text-[14px] text-muted transition-colors hover:bg-surface-container hover:text-ink";

  return (
    <div className="flex flex-1 overflow-hidden font-sans">
      <aside className="flex w-52 shrink-0 flex-col border-r border-line bg-surface-dim md:w-[272px]">
        <Wordmark className="px-5 pt-5 pb-4" />

        <div className="px-3">
          <Link
            href="/"
            className="btn-ink flex h-10 items-center justify-center gap-2 rounded-control px-3 text-[14px] font-medium"
          >
            <SquarePen aria-hidden className="size-4 shrink-0" />
            New chat
          </Link>
        </div>

        <nav className="mt-3 flex flex-col gap-0.5 px-3">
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

        <p className="mt-6 mb-1.5 px-6 text-[12.5px] font-medium text-faint">Recent</p>
        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-2">
          <Suspense fallback={null}>
            <ConversationList />
          </Suspense>
        </nav>

        <div className="flex flex-col gap-0.5 border-t border-line p-3">
          <ThemeToggle className={quiet} />
          <button type="button" onClick={signOut} className={quiet}>
            <LogOut aria-hidden className="size-4 shrink-0" />
            Sign out
          </button>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col bg-surface">{children}</main>
    </div>
  );
}
