"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { listConversations } from "@/lib/chat";

export function ConversationList() {
  const pathname = usePathname();
  const { data: conversations } = useQuery({
    queryKey: ["conversations"],
    queryFn: listConversations,
  });

  return conversations?.map((conversation) => {
    const href = `/c/${conversation.id}` as const;
    const active = pathname === href;
    return (
      <Link
        key={conversation.id}
        href={href}
        title={conversation.title}
        className={`block truncate rounded-lg px-3 py-2 text-sm transition-colors ${
          active
            ? "bg-black/10 text-black dark:bg-white/15 dark:text-zinc-50"
            : "text-zinc-600 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10"
        }`}
      >
        {conversation.title}
      </Link>
    );
  });
}
