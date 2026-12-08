import { createClient } from "@/lib/supabase/client";

export type Role = "user" | "assistant";

export type Conversation = {
  id: string;
  title: string;
  updated_at: string;
};

export type Message = {
  id: string;
  role: Role;
  content: string;
};

// Conversations and messages are read and written straight from the browser.
// Row-level security scopes every query to the signed-in user, so none of this
// needs a backend route; `/api/chat` only streams the model's reply.

export async function listConversations(): Promise<Conversation[]> {
  const { data, error } = await createClient()
    .from("conversations")
    .select("id, title, updated_at")
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data;
}

export async function listMessages(conversationId: string): Promise<Message[]> {
  const { data, error } = await createClient()
    .from("messages")
    .select("id, role, content")
    .eq("conversation_id", conversationId)
    .order("created_at");
  if (error) throw new Error(error.message);
  return data;
}

export async function addMessage(
  conversationId: string,
  role: Role,
  content: string,
): Promise<void> {
  const { error } = await createClient()
    .from("messages")
    .insert({ conversation_id: conversationId, role, content });
  if (error) throw new Error(error.message);
}

// A title from the first message, rather than a second model call for it.
function titleFrom(text: string): string {
  const line = text.trim().split("\n", 1)[0];
  return line.length > 60 ? `${line.slice(0, 60)}…` : line;
}

export async function startConversation(firstMessage: string): Promise<string> {
  const { data, error } = await createClient()
    .from("conversations")
    .insert({ title: titleFrom(firstMessage) })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  await addMessage(data.id, "user", firstMessage);
  return data.id;
}

/** Streams a reply, calling `onText` with the text so far. Resolves to all of it. */
export async function streamReply(
  messages: Pick<Message, "role" | "content">[],
  onText: (soFar: string) => void,
): Promise<string> {
  const {
    data: { session },
  } = await createClient().auth.getSession();

  const response = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session?.access_token ?? ""}`,
    },
    body: JSON.stringify({ messages }),
  });
  if (!response.ok || !response.body) {
    throw new Error(`Chat API returned ${response.status}`);
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let full = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return full;
    full += value;
    onText(full);
  }
}
