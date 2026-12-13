"use client";

import { useQuery } from "@tanstack/react-query";
import { downloadUrl, type Attachment } from "@/lib/chat";

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const FILE_COLORS: Record<string, string> = {
  pdf: "#e5484d",
  doc: "#2f6fe4",
  docx: "#2f6fe4",
  txt: "#52525b",
  md: "#3f3f46",
  csv: "#2f9e44",
  xls: "#2f9e44",
  xlsx: "#2f9e44",
  ppt: "#f0712c",
  pptx: "#f0712c",
  png: "#9b5de5",
  jpg: "#9b5de5",
  jpeg: "#9b5de5",
  gif: "#9b5de5",
  webp: "#9b5de5",
  json: "#d97706",
};

/** A small document with a folded corner, coloured by file type, as on the
 *  landing page. Unknown types are grey; long extensions are cut to four. */
export function FileIcon({ name, size = 24 }: { name: string; size?: number }) {
  const ext = name.includes(".") ? (name.split(".").pop() ?? "").toLowerCase() : "";
  const color = FILE_COLORS[ext] ?? "#71717a";
  return (
    <svg width={size} height={(size * 28) / 24} viewBox="0 0 24 28" aria-hidden className="shrink-0">
      <path d="M4 1h11l7 7v17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2z" fill={color} />
      <path d="M15 1v5a2 2 0 0 0 2 2h5z" fill="#fff" fillOpacity=".45" />
      <text x="12" y="22" textAnchor="middle" fontSize={ext.length > 3 ? 5.5 : 6.5} fontWeight="700" fill="#fff" fontFamily="inherit">
        {ext.slice(0, 4).toUpperCase()}
      </text>
    </svg>
  );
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
          className="max-h-60 rounded-[16px] border border-line object-contain"
        />
      </a>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="flex items-center gap-2 rounded-chip border border-line bg-surface-dim px-3 py-2 text-[12.5px] text-body transition-colors hover:border-line-warm hover:bg-surface-container"
    >
      <FileIcon name={attachment.name} size={18} />
      <span className="truncate font-medium text-ink">{attachment.name}</span>
      <span className="shrink-0 text-subtle">
        {formatSize(attachment.size)}
      </span>
    </a>
  );
}
