"use client";

import { useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AsciiVeil } from "@/components/ascii-veil";
import { Composer } from "@/components/composer";
import { DEFAULT_MODEL, startConversation, type Attachment } from "@/lib/chat";

const starter =
  "flex cursor-pointer items-center gap-2 rounded-chip border border-line bg-surface/80 px-3.5 py-2 text-[14px] text-body backdrop-blur-sm transition-colors hover:border-line-warm hover:bg-surface hover:text-ink";

const starterIcon = "size-4 shrink-0 text-subtle";

// The landing hero's hills, an Unsplash original.
const rollingHills =
  "https://images.unsplash.com/photo-1771556708464-ffda8c4a3a1e?auto=format";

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
      {/* The landing hero's hills and ASCII glow, fading up into the page so
          they never sit behind the composer. */}
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-[46%] [mask-image:linear-gradient(to_bottom,transparent,black_45%)]"
      >
        <Image
          src={rollingHills}
          alt=""
          fill
          priority
          sizes="(min-width: 768px) 80vw, 100vw"
          className="object-cover object-[50%_58%] dark:brightness-[0.55]"
        />
        <AsciiVeil />
      </div>

      <div className="relative mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 pb-[18vh]">
        <h1 className="mb-8 text-center text-[40px] leading-[1.08] font-normal tracking-[-0.035em] text-balance text-ink sm:text-[52px]">
          What are we looking into?
        </h1>
        <Composer
          onSend={send}
          disabled={pending}
          model={model}
          onModelChange={setModel}
        />
        <div className="mt-4 flex flex-wrap justify-center gap-2">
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
