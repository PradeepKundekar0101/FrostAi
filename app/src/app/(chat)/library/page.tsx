"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { FileIcon, formatSize } from "@/components/attachment";
import { Badge } from "@/components/brand";
import { downloadUrl, listDocuments, uploadFile, type Document } from "@/lib/chat";

const TABS = ["All", "Media", "Files"] as const;
type Tab = (typeof TABS)[number];

function isMedia(mime: string): boolean {
  return /^(image|video|audio)\//.test(mime);
}

function Thumbnail({ document }: { document: Document }) {
  const { data: url } = useQuery({
    // Shares the signed link with the one a chat message already asked for.
    queryKey: ["attachment-url", document.key],
    queryFn: () => downloadUrl(document.key),
    staleTime: 50 * 60 * 1000,
    enabled: document.mime.startsWith("image/"),
  });

  if (document.mime.startsWith("image/") && url) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element -- signed URL on a
         bucket, not a host next/image can be configured for. */
      <img
        src={url}
        alt=""
        className="h-full w-full object-cover"
      />
    );
  }

  // Files without a preview get the coloured type icon. A name with no
  // extension borrows one from the mime type.
  const name = document.name.includes(".")
    ? document.name
    : `${document.name}.${document.mime.split("/").pop()}`;
  return <FileIcon name={name} size={44} />;
}

function Card({ document }: { document: Document }) {
  async function open() {
    window.open(await downloadUrl(document.key), "_blank", "noopener");
  }

  return (
    <button
      type="button"
      onClick={open}
      title={document.name}
      className="group flex flex-col overflow-hidden rounded-[20px] border border-line bg-surface text-left transition-[border-color,box-shadow] hover:border-line-warm hover:shadow-float"
    >
      <span className="flex aspect-4/3 items-center justify-center overflow-hidden bg-surface-dim">
        <Thumbnail document={document} />
      </span>
      <span className="flex flex-col gap-0.5 border-t border-line-soft px-3.5 py-3">
        <span className="truncate text-[14px] font-medium text-ink">
          {document.name}
        </span>
        <span className="text-[12.5px] text-subtle">
          {formatSize(document.size)} ·{" "}
          {new Date(document.created_at).toLocaleDateString()}
        </span>
      </span>
    </button>
  );
}

export default function LibraryPage() {
  const [tab, setTab] = useState<Tab>("All");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const { data: documents, isPending } = useQuery({
    queryKey: ["documents"],
    queryFn: listDocuments,
  });

  const upload = useMutation({
    mutationFn: async (files: FileList) => {
      await Promise.all(Array.from(files).map(uploadFile));
    },
    onMutate: () => setError(null),
    onError: (cause: Error) => setError(cause.message),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      if (fileInput.current) fileInput.current.value = "";
    },
  });

  const query = search.trim().toLowerCase();
  const shown = documents?.filter(
    (document) =>
      (tab === "All" ||
        (tab === "Media") === isMedia(document.mime)) &&
      (!query || document.name.toLowerCase().includes(query)),
  );

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-12 md:px-10">
        <header className="flex items-end justify-between gap-4">
          <div className="flex flex-col gap-4">
            <Badge>Library</Badge>
            <h1 className="text-[36px] leading-[1.1] font-normal tracking-[-0.03em] text-ink md:text-[44px]">
              Your files, within reach
            </h1>
          </div>
          <input
            ref={fileInput}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => e.target.files && upload.mutate(e.target.files)}
          />
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={upload.isPending}
            className="btn-ink flex h-11 shrink-0 items-center rounded-control px-[18px] text-[15px] font-medium"
          >
            {upload.isPending ? "Uploading…" : "Upload files"}
          </button>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-control bg-surface-container p-1">
            {TABS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setTab(option)}
                className={`rounded-[10px] px-4 py-1.5 text-[14px] transition-colors ${
                  tab === option
                    ? "bg-surface font-medium text-ink shadow-[0_1px_2px_rgb(9_9_11/0.08)]"
                    : "text-muted hover:text-ink"
                }`}
              >
                {option}
              </button>
            ))}
          </div>

          <label className="ml-auto flex w-full max-w-72 items-center gap-2 rounded-control border border-line-warm bg-surface px-4 py-2.5 focus-within:border-faint">
            <svg
              viewBox="0 0 20 20"
              aria-hidden
              className="size-4 shrink-0 fill-none stroke-subtle stroke-2"
            >
              <circle cx="9" cy="9" r="5.5" />
              <path d="m13.5 13.5 3.5 3.5" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search"
              aria-label="Search the library"
              className="w-full bg-transparent text-[14px] text-ink outline-none placeholder:text-faint"
            />
          </label>
        </div>

        {error && <p className="text-[14px] text-red-600 dark:text-red-400">{error}</p>}

        {isPending ? null : shown?.length ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {shown.map((document) => (
              <Card key={document.key} document={document} />
            ))}
          </div>
        ) : (
          <div className="rounded-card border border-line bg-surface-dim px-8 py-10 text-center">
            <p className="text-[20px] tracking-[-0.02em] text-ink">
              {documents?.length ? "Nothing matches" : "Your library is empty"}
            </p>
            <p className="mt-2 text-[15px] text-subtle">
              {documents?.length
                ? "Try another search, or a different tab."
                : "Upload files to keep them within reach."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
