"use client";

import { useQuery } from "@tanstack/react-query";
import { MessageSquare } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { listConversations } from "@/lib/chat";

/** A sidebar link that knows whether it is the page you are on.
 *
 * usePathname has no value during a prerender, so every caller has to be
 * inside a <Suspense> for the build to get past this route.
 */
export function NavLink({
  href,
  title,
  icon,
  children,
}: {
  href: string;
  title?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  const active = usePathname() === href;
  return (
    <Link
      href={href}
      title={title}
      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
        active
          ? "bg-black/10 font-medium text-black dark:bg-white/15 dark:text-zinc-50"
          : "text-zinc-600 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10"
      }`}
    >
      {icon}
      <span className="truncate">{children}</span>
    </Link>
  );
}

export function ConversationList() {
  const { data: conversations } = useQuery({
    queryKey: ["conversations"],
    queryFn: listConversations,
  });

  return conversations?.map((conversation) => (
    <NavLink
      key={conversation.id}
      href={`/c/${conversation.id}`}
      title={conversation.title}
      icon={<MessageSquare aria-hidden className="size-4 shrink-0" />}
    >
      {conversation.title}
    </NavLink>
  ));
}
