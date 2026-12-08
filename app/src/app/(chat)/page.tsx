"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Composer } from "@/components/composer";
import { DEFAULT_MODEL, startConversation, type Attachment } from "@/lib/chat";

const starter =
  "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-zinc-500 transition-colors hover:bg-black/5 hover:text-black focus-visible:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-zinc-50 dark:focus-visible:bg-white/10";

const starterIcon = "size-4.5 shrink-0 text-zinc-400 dark:text-zinc-500";

export default function NewChatPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [model, setModel] = useState<string>(DEFAULT_MODEL);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The reply is not started here: the conversation page streams one whenever
  // the last stored message is still unanswered, which also covers a reload.
  async function send(text: string, attachments: Attachment[], skill: string | null) {
    setPending(true);
    setError(null);
    try {
      const id = await startConversation(text, model, attachments, skill);
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      router.push(`/c/${id}`);
    } catch (cause) {
      setError((cause as Error).message);
      setPending(false);
    }
  }

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      {/* Backgrounds from the Super Visuals library: a watercolour horizon for
          light, sapphire light curtains for dark. Masked so both fade out well
          before they reach the composer. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-[url(/backgrounds/pastel-hills.webp)] bg-cover bg-bottom bg-no-repeat opacity-90 [mask-image:linear-gradient(to_top,black_35%,transparent)] dark:bg-[url(/backgrounds/sapphire-curtains.webp)] dark:opacity-30"
      />

      <div className="relative mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 pb-16">
        <h1 className="mb-7 text-center text-[2.125rem] leading-tight font-medium tracking-[-0.03em] text-black sm:text-[2.5rem] dark:text-zinc-50">
          What are we looking into?
        </h1>
        <Composer
          onSend={send}
          disabled={pending}
          model={model}
          onModelChange={setModel}
        />
        <div className="mt-3 flex flex-col items-start px-1.5">
          {/* Opens the composer's own file input, so attaching from here goes
              through the same upload as the + button inside it. */}
          <button
            type="button"
            onClick={() => document.getElementById("composer-files")?.click()}
            className={starter}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className={starterIcon}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
              <path d="M14 3v5h5" />
            </svg>
            Attach a document
          </button>

          <Link href="/library" className={starter}>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className={starterIcon}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3 4 7l8 4 8-4-8-4ZM4 12l8 4 8-4M4 17l8 4 8-4" />
            </svg>
            Browse your library
          </Link>
        </div>

        {error && (
          <p className="mt-3 text-center text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
