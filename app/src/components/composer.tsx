"use client";

import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { FileIcon, formatSize } from "@/components/attachment";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MODELS, uploadFile, type Attachment } from "@/lib/chat";
import { listSkills, type Skill } from "@/lib/memory";

export function Composer({
  onSend,
  disabled,
  model,
  onModelChange,
}: {
  onSend: (text: string, attachments: Attachment[], skill: string | null) => void;
  disabled?: boolean;
  model: string;
  onModelChange: (model: string) => void;
}) {
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(0);
  const [skill, setSkill] = useState<Skill | null>(null);
  const [highlighted, setHighlighted] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  const { data: skills } = useQuery({ queryKey: ["skills"], queryFn: listSkills });

  // The picker is open while a `/word` is being typed at the very start of the
  // message, which is the only place it could mean a skill rather than a
  // slash in a sentence or a path.
  const typed = /^\/(\S*)$/.exec(text);
  const matches =
    typed && skills
      ? skills.filter((option) =>
          option.name.toLowerCase().includes(typed[1].toLowerCase()),
        )
      : [];
  const picking = matches.length > 0;

  function choose(option: Skill) {
    setSkill(option);
    setText("");
    setHighlighted(0);
    input.current?.focus();
  }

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
    setSkill(null);
    if (input.current) input.current.style.height = "auto";
    onSend(trimmed, attachments, skill?.name ?? null);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // While the picker is open the arrows and Enter belong to it, so a skill
    // can be chosen without leaving the keyboard.
    if (picking) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : matches.length - 1;
        setHighlighted((current) => (current + step) % matches.length);
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        choose(matches[Math.min(highlighted, matches.length - 1)]);
        return;
      }
      if (event.key === "Escape") {
        setText("");
        return;
      }
    }

    // Backspace on an empty box takes the skill off, the way it takes off a
    // chip in a tag field.
    if (event.key === "Backspace" && !text && skill) {
      setSkill(null);
      return;
    }

    // Enter sends, shift+Enter adds a line, as in most chat apps.
    if (event.key === "Enter" && !event.shiftKey) submit(event);
  }

  const busy = disabled || uploading > 0;
  const empty = !text.trim() && attachments.length === 0;

  return (
    <form onSubmit={submit} className="relative flex flex-col gap-2">
      {picking && (
        <ul
          role="listbox"
          aria-label="Skills"
          className="absolute bottom-full left-0 z-10 mb-2 w-full overflow-hidden rounded-[20px] border border-line bg-surface p-1.5 shadow-float"
        >
          {matches.map((option, index) => (
            <li key={option.id}>
              <button
                type="button"
                role="option"
                aria-selected={index === highlighted}
                onMouseEnter={() => setHighlighted(index)}
                // mousedown, not click: the textarea loses focus first
                // otherwise and the picker closes before the click lands.
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(option);
                }}
                className={`flex w-full flex-col items-start gap-0.5 rounded-chip px-3.5 py-2 text-left ${
                  index === highlighted ? "bg-surface-container" : ""
                }`}
              >
                <span className="text-[14px] font-medium text-ink">
                  {option.name}
                </span>
                <span className="line-clamp-1 text-[12.5px] text-subtle">
                  {option.description}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="rounded-[24px] border border-line-warm bg-surface shadow-float transition-colors focus-within:border-faint">
        {skill && (
          <div className="px-3 pt-3">
            <span className="flex w-fit items-center gap-1.5 rounded-chip bg-surface-container py-1.5 pr-1.5 pl-3 text-[12.5px] font-medium text-body">
              <Sparkles aria-hidden className="size-3.5 shrink-0" />
              {skill.name}
              <button
                type="button"
                aria-label={`Do not use the ${skill.name} skill`}
                onClick={() => setSkill(null)}
                className="grid size-5 place-items-center rounded-full text-subtle transition-colors hover:bg-surface-container-high hover:text-ink"
              >
                <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </span>
          </div>
        )}

        {(attachments.length > 0 || uploading > 0) && (
          <div className="flex flex-wrap gap-2 px-3 pt-3">
            {attachments.map((attachment) => (
              <span
                key={attachment.key}
                className="flex items-center gap-2 rounded-chip bg-surface-container py-1.5 pr-1.5 pl-2.5 text-[12.5px] text-body"
              >
                <FileIcon name={attachment.name} size={16} />
                <span className="max-w-50 truncate">{attachment.name}</span>
                <span className="text-subtle">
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
                  className="grid size-5 place-items-center rounded-full text-subtle transition-colors hover:bg-surface-container-high hover:text-ink"
                >
                  <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </span>
            ))}
            {uploading > 0 && (
              <span className="rounded-chip border border-dashed border-line-warm px-3 py-1.5 text-[12.5px] text-subtle">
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
          placeholder="Ask anything, or / for a skill"
          className="max-h-48 w-full resize-none bg-transparent px-5 pt-4 pb-1 text-[16px] leading-6 text-ink outline-none placeholder:text-faint"
        />

        <div className="flex items-center gap-1 px-2.5 pb-2.5 pl-3">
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
            className="grid size-9 shrink-0 place-items-center rounded-control text-subtle transition-colors hover:bg-surface-container hover:text-ink focus-visible:bg-surface-container"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>

          <Select value={model} onValueChange={onModelChange}>
            <SelectTrigger
              size="sm"
              aria-label="Model"
              className="min-w-0 rounded-chip border-0 bg-transparent px-2.5 text-[14px] text-muted shadow-none transition-colors hover:bg-surface-container focus-visible:ring-0 data-[size=sm]:h-8 dark:bg-transparent dark:hover:bg-surface-container"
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
            className="btn-ink ml-auto grid size-10 shrink-0 place-items-center rounded-control"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 19V5M6 11l6-6 6 6" />
            </svg>
          </button>
        </div>
      </div>

      {error && (
        <p className="px-1 text-[12.5px] text-red-600 dark:text-red-400">{error}</p>
      )}
    </form>
  );
}
