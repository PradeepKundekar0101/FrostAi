"use client";

import { useQuery } from "@tanstack/react-query";
import { downloadUrl, type Attachment } from "@/lib/chat";

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function AttachmentView({ attachment }: { attachment: Attachment }) {
  const { data: url } = useQuery({
    queryKey: ["attachment-url", attachment.key],
    queryFn: () => downloadUrl(attachment.key),
    // The signed link lasts an hour; refetch before it lapses.
    staleTime: 50 * 60 * 1000,
  });

  if (attachment.mime.startsWith("image/")) {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="block">
        {/* eslint-disable-next-line @next/next/no-img-element -- signed URL on
            a bucket, not a host next/image can be configured for. */}
        <img
          src={url}
          alt={attachment.name}
          className="max-h-60 rounded-lg border border-black/10 object-contain dark:border-white/15"
        />
      </a>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="flex items-center gap-2 rounded-lg border border-black/10 px-3 py-2 text-xs transition-colors hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
    >
      <span className="truncate font-medium">{attachment.name}</span>
      <span className="shrink-0 text-zinc-500 dark:text-zinc-400">
        {formatSize(attachment.size)}
      </span>
    </a>
  );
}
