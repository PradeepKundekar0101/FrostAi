"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { formatSize } from "@/components/attachment";
import { downloadUrl, listDocuments, uploadFile, type Document } from "@/lib/chat";

const TABS = ["All", "Media", "Files"] as const;
type Tab = (typeof TABS)[number];

function isMedia(mime: string): boolean {
  return /^(image|video|audio)\//.test(mime);
}

/** The extension, for the tile that stands in for a file with no preview. */
function kind(document: Document): string {
  const extension = document.name.split(".").pop() ?? "";
  return extension && extension.length <= 4
    ? extension.toUpperCase()
    : document.mime.split("/").pop()!.slice(0, 4).toUpperCase();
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

  return (
    <span className="text-xs font-medium tracking-wide text-zinc-500 dark:text-zinc-400">
      {kind(document)}
    </span>
  );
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
      className="group flex flex-col overflow-hidden rounded-xl border border-black/10 bg-white text-left transition-colors hover:border-black/25 dark:border-white/15 dark:bg-zinc-950 dark:hover:border-white/35"
    >
      <span className="flex aspect-4/3 items-center justify-center overflow-hidden bg-zinc-50 dark:bg-zinc-900">
        <Thumbnail document={document} />
      </span>
      <span className="flex flex-col gap-0.5 px-3 py-2.5">
        <span className="truncate text-sm font-medium text-black dark:text-zinc-50">
          {document.name}
        </span>
        <span className="text-xs text-zinc-500 dark:text-zinc-400">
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
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-10">
        <header className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold text-black dark:text-zinc-50">
            Library
          </h1>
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
            className="rounded-full border border-black/15 px-4 py-2 text-sm font-medium text-black transition-colors hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:text-zinc-50 dark:hover:bg-white/10"
          >
            {upload.isPending ? "Uploading…" : "Upload files"}
          </button>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            {TABS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setTab(option)}
                className={`rounded-full px-4 py-1.5 text-sm transition-colors ${
                  tab === option
                    ? "bg-black/10 font-medium text-black dark:bg-white/15 dark:text-zinc-50"
                    : "text-zinc-500 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10"
                }`}
              >
                {option}
              </button>
            ))}
          </div>

          <label className="ml-auto flex w-full max-w-72 items-center gap-2 rounded-full border border-black/10 px-4 py-2 focus-within:border-black/30 dark:border-white/15 dark:focus-within:border-white/35">
            <svg
              viewBox="0 0 20 20"
              aria-hidden
              className="size-4 shrink-0 fill-none stroke-zinc-500 stroke-2 dark:stroke-zinc-400"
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
              className="w-full bg-transparent text-sm text-black outline-none placeholder:text-zinc-400 dark:text-zinc-50"
            />
          </label>
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        {isPending ? null : shown?.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {shown.map((document) => (
              <Card key={document.key} document={document} />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-black/10 px-6 py-5 dark:border-white/15">
            <p className="text-sm font-medium text-black dark:text-zinc-50">
              {documents?.length ? "Nothing matches" : "Your library is empty"}
            </p>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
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
