"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Composer } from "@/components/composer";
import {
  DEFAULT_MODEL,
  startConversation,
  type Attachment,
} from "@/lib/chat";

export default function NewChatPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [model, setModel] = useState<string>(DEFAULT_MODEL);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The reply is not started here: the conversation page streams one whenever
  // the last stored message is still unanswered, which also covers a reload.
  async function send(text: string, attachments: Attachment[]) {
    setPending(true);
    setError(null);
    try {
      const id = await startConversation(text, model, attachments);
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      router.push(`/c/${id}`);
    } catch (cause) {
      setError((cause as Error).message);
      setPending(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 p-6">
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-black dark:text-zinc-50">
          frostai
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          What would you like to know?
        </p>
      </div>
      <Composer
        onSend={send}
        disabled={pending}
        model={model}
        onModelChange={setModel}
      />
      {error && (
        <p className="text-center text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
