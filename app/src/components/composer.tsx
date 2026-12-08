"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { formatSize } from "@/components/attachment";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  const input = useRef<HTMLTextAreaElement>(null);

  // The box grows with the text up to max-h, so a long question is readable
  // without a scrollbar or a resize handle inside the surface.
  function fit() {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }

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
    if (input.current) input.current.style.height = "auto";
    onSend(trimmed, attachments);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, shift+Enter adds a line, as in most chat apps.
    if (event.key === "Enter" && !event.shiftKey) submit(event);
  }

  const busy = disabled || uploading > 0;
  const empty = !text.trim() && attachments.length === 0;

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="rounded-3xl border border-black/10 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] transition-colors focus-within:border-black/25 dark:border-white/15 dark:bg-zinc-950 dark:shadow-none dark:focus-within:border-white/30">
        {(attachments.length > 0 || uploading > 0) && (
          <div className="flex flex-wrap gap-2 px-3 pt-3">
            {attachments.map((attachment) => (
              <span
                key={attachment.key}
                className="flex items-center gap-2 rounded-full bg-black/5 py-1.5 pr-1.5 pl-3 text-xs dark:bg-white/10"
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
                  className="grid size-5 place-items-center rounded-full text-zinc-500 transition-colors hover:bg-black/10 hover:text-black dark:text-zinc-400 dark:hover:bg-white/15 dark:hover:text-zinc-50"
                >
                  <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </span>
            ))}
            {uploading > 0 && (
              <span className="rounded-full border border-dashed border-black/15 px-3 py-1.5 text-xs text-zinc-500 dark:border-white/20 dark:text-zinc-400">
                Uploading {uploading}…
              </span>
            )}
          </div>
        )}

        <textarea
          ref={input}
          rows={1}
          autoFocus
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            fit();
          }}
          onKeyDown={onKeyDown}
          placeholder="Ask anything, or attach a document"
          className="max-h-48 w-full resize-none bg-transparent px-4.5 pt-4 pb-1 text-[0.9375rem] leading-6 text-black outline-none placeholder:text-zinc-400 dark:text-zinc-50 dark:placeholder:text-zinc-500"
        />

        <div className="flex items-center gap-1 px-2.5 pb-2.5">
          <input
            ref={fileInput}
            id="composer-files"
            type="file"
            multiple
            className="hidden"
            onChange={(e) => e.target.files && addFiles(e.target.files)}
          />
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            aria-label="Attach files"
            className="grid size-9 shrink-0 place-items-center rounded-full text-zinc-500 transition-colors hover:bg-black/5 hover:text-black focus-visible:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-zinc-50 dark:focus-visible:bg-white/10"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>

          <Select value={model} onValueChange={onModelChange}>
            <SelectTrigger
              size="sm"
              aria-label="Model"
              className="min-w-0 rounded-full border-0 bg-transparent px-2.5 text-sm text-zinc-600 shadow-none transition-colors hover:bg-black/5 focus-visible:ring-0 data-[size=sm]:h-8 dark:bg-transparent dark:text-zinc-400 dark:hover:bg-white/10"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start" position="popper" sideOffset={6}>
              {MODELS.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <button
            type="submit"
            disabled={busy || empty}
            aria-label="Send message"
            className="ml-auto grid size-9 shrink-0 place-items-center rounded-full bg-black text-white transition-colors hover:bg-zinc-700 disabled:bg-black/10 disabled:text-black/30 dark:bg-zinc-50 dark:text-black dark:hover:bg-white dark:disabled:bg-white/15 dark:disabled:text-white/40"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 19V5M6 11l6-6 6 6" />
            </svg>
          </button>
        </div>
      </div>

      {error && (
        <p className="px-1 text-xs text-red-600 dark:text-red-400">{error}</p>
      )}
    </form>
  );
}
