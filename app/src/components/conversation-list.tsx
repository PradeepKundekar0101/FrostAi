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
      className={`flex items-center gap-2.5 rounded-chip px-3 py-2 text-[14px] transition-colors ${
        active
          ? "bg-surface-container-high/70 font-medium text-ink"
          : "text-muted hover:bg-surface-container hover:text-ink"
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
