"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";

export function Composer({
  onSend,
  disabled,
}: {
  onSend: (text: string) => void;
  disabled?: boolean;
}) {
  const [text, setText] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    setText("");
    onSend(trimmed);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, shift+Enter adds a line, as in most chat apps.
    if (event.key === "Enter" && !event.shiftKey) submit(event);
  }

  return (
    <form onSubmit={submit} className="flex items-end gap-2">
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
        disabled={disabled || !text.trim()}
        className="h-11 rounded-lg bg-black px-4 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40 dark:bg-zinc-50 dark:text-black"
      >
        Send
      </button>
    </form>
  );
}
