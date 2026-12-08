"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { formatSize } from "@/components/attachment";
import { MODELS, uploadFile, type Attachment } from "@/lib/chat";

export function Composer({
  onSend,
  disabled,
  model,
  onModelChange,
}: {
  onSend: (text: string, attachments: Attachment[]) => void;
  disabled?: boolean;
  model: string;
  onModelChange: (model: string) => void;
}) {
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // Files go up as they are picked, so a slow upload does not stall the send
  // and a rejected one is reported while there is still something to fix.
  async function addFiles(files: FileList) {
    setError(null);
    setUploading((n) => n + files.length);
    await Promise.all(
      Array.from(files).map(async (file) => {
        try {
          const attachment = await uploadFile(file);
          setAttachments((current) => [...current, attachment]);
        } catch (cause) {
          setError((cause as Error).message);
        } finally {
          setUploading((n) => n - 1);
        }
      }),
    );
    if (fileInput.current) fileInput.current.value = "";
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = text.trim();
    if ((!trimmed && attachments.length === 0) || disabled || uploading > 0) return;
    setText("");
    setAttachments([]);
    onSend(trimmed, attachments);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, shift+Enter adds a line, as in most chat apps.
    if (event.key === "Enter" && !event.shiftKey) submit(event);
  }

  const busy = disabled || uploading > 0;

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      {(attachments.length > 0 || uploading > 0) && (
        <div className="flex flex-wrap gap-2">
          {attachments.map((attachment) => (
            <span
              key={attachment.key}
              className="flex items-center gap-2 rounded-lg border border-black/10 px-2.5 py-1.5 text-xs dark:border-white/15"
            >
              <span className="max-w-50 truncate">{attachment.name}</span>
              <span className="text-zinc-500 dark:text-zinc-400">
                {formatSize(attachment.size)}
              </span>
              <button
                type="button"
                aria-label={`Remove ${attachment.name}`}
                onClick={() =>
                  setAttachments((current) =>
                    current.filter((a) => a.key !== attachment.key),
                  )
                }
                className="text-zinc-500 hover:text-black dark:text-zinc-400 dark:hover:text-zinc-50"
              >
                ×
              </button>
            </span>
          ))}
          {uploading > 0 && (
            <span className="rounded-lg border border-dashed border-black/15 px-2.5 py-1.5 text-xs text-zinc-500 dark:border-white/20 dark:text-zinc-400">
              Uploading {uploading}…
            </span>
          )}
        </div>
      )}

      <div className="flex items-end gap-2">
        <select
          value={model}
          onChange={(e) => onModelChange(e.target.value)}
          aria-label="Model"
          className="h-11 rounded-lg border border-black/10 bg-white px-2 text-sm text-black outline-none focus:border-black/30 dark:border-white/15 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:border-white/35"
        >
          {MODELS.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>

        <input
          ref={fileInput}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => e.target.files && addFiles(e.target.files)}
        />
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          aria-label="Attach files"
          className="h-11 rounded-lg border border-black/10 px-3 text-sm font-medium text-black transition-colors hover:bg-zinc-50 dark:border-white/15 dark:text-zinc-50 dark:hover:bg-zinc-900"
        >
          Attach
        </button>

        <textarea
          rows={1}
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Ask anything…"
          className="max-h-48 min-h-11 flex-1 resize-y rounded-lg border border-black/10 bg-white px-3 py-2.5 text-sm text-black outline-none placeholder:text-zinc-400 focus:border-black/30 dark:border-white/15 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:border-white/35"
        />
        <button
          type="submit"
          disabled={busy || (!text.trim() && attachments.length === 0)}
          className="h-11 rounded-lg bg-black px-4 text-sm font-medium text-white transition-colors hover:opacity-90 disabled:bg-black/10 disabled:text-black/40 dark:bg-zinc-50 dark:text-black dark:disabled:bg-white/15 dark:disabled:text-white/40"
        >
          Send
        </button>
      </div>

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      )}
    </form>
  );
}
