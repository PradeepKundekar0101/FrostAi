"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import { Composer } from "@/components/composer";
import { addMessage, listMessages, streamReply, type Message } from "@/lib/chat";

export function Conversation() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [streamed, setStreamed] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const answering = useRef<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  const { data: messages, isPending } = useQuery({
    queryKey: ["messages", id],
    queryFn: () => listMessages(id),
  });

  // One rule drives every reply: if the last stored message is the user's, it
  // still needs answering. Sending a message is therefore just an insert, and
  // a reply interrupted by a reload or a tab close resumes on the next visit.
  useEffect(() => {
    const last = messages?.at(-1);
    if (!messages || !last) return;
    if (last.role !== "user" || answering.current === last.id) return;

    answering.current = last.id;
    setStreamed("");
    setError(null);

    streamReply(
      messages.map(({ role, content }) => ({ role, content })),
      setStreamed,
    )
      .then(async (reply) => {
        if (reply.trim()) await addMessage(id, "assistant", reply);
        setStreamed(null);
        await queryClient.invalidateQueries({ queryKey: ["messages", id] });
        queryClient.invalidateQueries({ queryKey: ["conversations"] });
      })
      .catch((cause: Error) => {
        setStreamed(null);
        setError(cause.message);
      });
  }, [messages, id, queryClient]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages, streamed]);

  async function send(text: string) {
    setError(null);
    try {
      await addMessage(id, "user", text);
      await queryClient.invalidateQueries({ queryKey: ["messages", id] });
    } catch (cause) {
      setError((cause as Error).message);
    }
  }

  const waiting = streamed !== null;

  return (
    <>
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-6">
          {isPending ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading…</p>
          ) : (
            messages?.map((message) => <Bubble key={message.id} {...message} />)
          )}

          {waiting && (
            <Bubble
              role="assistant"
              content={streamed || "…"}
              id="streaming"
            />
          )}
          {error && (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          )}
          <div ref={bottom} />
        </div>
      </div>

      <div className="border-t border-black/10 dark:border-white/15">
        <div className="mx-auto w-full max-w-3xl p-4">
          <Composer onSend={send} disabled={waiting} />
        </div>
      </div>
    </>
  );
}

function Bubble({ role, content }: Message) {
  const user = role === "user";
  return (
    <div className={user ? "flex justify-end" : "flex justify-start"}>
      <div
        className={`max-w-[85%] rounded-xl px-4 py-2.5 text-sm ${
          user
            ? "bg-black whitespace-pre-wrap text-white dark:bg-zinc-50 dark:text-black"
            : "markdown border border-black/10 text-black dark:border-white/15 dark:text-zinc-50"
        }`}
      >
        {/* Only the model writes Markdown; the user's own text stays as typed. */}
        {user ? (
          content
        ) : (
          <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]}>{content}</ReactMarkdown>
        )}
      </div>
    </div>
  );
}
