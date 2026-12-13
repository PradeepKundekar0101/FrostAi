"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import { AttachmentView } from "@/components/attachment";
import { Composer } from "@/components/composer";
import {
  addMessage,
  DEFAULT_MODEL,
  getConversation,
  listMessages,
  remember,
  setModel,
  streamReply,
  type Attachment,
  type Message,
} from "@/lib/chat";

export function Conversation() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [streamed, setStreamed] = useState<string | null>(null);
  const [streamedSkill, setStreamedSkill] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const answering = useRef<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  const { data: messages, isPending } = useQuery({
    queryKey: ["messages", id],
    queryFn: () => listMessages(id),
  });

  const { data: conversation } = useQuery({
    queryKey: ["conversation", id],
    queryFn: () => getConversation(id),
  });
  const model = conversation?.model ?? DEFAULT_MODEL;

  // One rule drives every reply: if the last stored message is the user's, it
  // still needs answering. Sending a message is therefore just an insert, and
  // a reply interrupted by a reload or a tab close resumes on the next visit.
  useEffect(() => {
    const last = messages?.at(-1);
    if (!messages || !last) return;
    if (last.role !== "user" || answering.current === last.id) return;

    answering.current = last.id;
    setStreamed("");
    setStreamedSkill(null);
    setError(null);

    streamReply(
      messages.map(({ role, content, attachments }) => ({
        role,
        content,
        attachments,
      })),
      model,
      setStreamed,
      // The skill the user typed was stored on their own message, so it
      // survives the reload that resumes an interrupted reply.
      last.skill,
      setStreamedSkill,
    )
      .then(async ({ text, skill }) => {
        if (text.trim()) await addMessage(id, "assistant", text, [], skill);
        setStreamed(null);
        setStreamedSkill(null);
        await queryClient.invalidateQueries({ queryKey: ["messages", id] });
        queryClient.invalidateQueries({ queryKey: ["conversations"] });
        // Semantic memory, learned from the exchange that just finished. Fire
        // and forget, and nothing in the thread depends on it.
        if (text.trim()) remember(last.content, text).catch(() => {});
      })
      .catch((cause: Error) => {
        setStreamed(null);
        setStreamedSkill(null);
        setError(cause.message);
      });
  }, [messages, model, id, queryClient]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages, streamed]);

  async function send(text: string, attachments: Attachment[], skill: string | null) {
    setError(null);
    try {
      await addMessage(id, "user", text, attachments, skill);
      await queryClient.invalidateQueries({ queryKey: ["messages", id] });
    } catch (cause) {
      setError((cause as Error).message);
    }
  }

  async function changeModel(next: string) {
    await setModel(id, next);
    queryClient.invalidateQueries({ queryKey: ["conversation", id] });
  }

  const waiting = streamed !== null;

  return (
    <>
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 pt-10 pb-6">
          {isPending ? (
            <p className="text-[14px] text-subtle">Loading…</p>
          ) : (
            messages?.map((message) => <Bubble key={message.id} {...message} />)
          )}

          {waiting && (
            <Bubble
              role="assistant"
              content={streamed || "…"}
              id="streaming"
              attachments={[]}
              skill={streamedSkill}
            />
          )}
          {error && (
            <p className="text-[14px] text-red-600 dark:text-red-400">{error}</p>
          )}
          <div ref={bottom} />
        </div>
      </div>

      {/* The thread fades out under the composer instead of meeting a rule. */}
      <div className="relative">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-10 h-10 bg-gradient-to-t from-surface to-transparent" />
        <div className="mx-auto w-full max-w-3xl px-6 pb-5">
          <Composer
            onSend={send}
            disabled={waiting}
            model={model}
            onModelChange={changeModel}
          />
        </div>
      </div>
    </>
  );
}

function Bubble({ role, content, attachments, skill }: Message) {
  const user = role === "user";
  return (
    <div
      className={`flex flex-col gap-2 ${user ? "items-end" : "items-start"}`}
    >
      {/* Only on the reply: on a user message the skill is the request, not
          something that happened. */}
      {!user && skill && (
        <p className="flex items-center gap-1.5 rounded-full bg-surface-dim px-2.5 py-1 text-[12.5px] text-muted ring-1 ring-line">
          <Sparkles aria-hidden className="size-3.5 shrink-0 text-grass" />
          Using <span className="font-medium text-ink">{skill}</span>
        </p>
      )}
      {attachments?.length > 0 && (
        <div
          className={`flex max-w-[85%] flex-wrap gap-2 ${user ? "justify-end" : ""}`}
        >
          {attachments.map((attachment) => (
            <AttachmentView key={attachment.key} attachment={attachment} />
          ))}
        </div>
      )}
      {content.trim().length > 0 && (
      <div
        className={`text-[15px] leading-[1.65] ${
          user
            ? "max-w-[80%] rounded-[18px] bg-surface-container px-4 py-2.5 whitespace-pre-wrap text-ink"
            : "markdown max-w-full text-body"
        }`}
      >
        {/* Only the model writes Markdown; the user's own text stays as typed. */}
        {user ? (
          content
        ) : (
          <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]}>
            {content}
          </ReactMarkdown>
        )}
      </div>
      )}
    </div>
  );
}
