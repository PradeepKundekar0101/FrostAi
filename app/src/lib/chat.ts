import { recordEvent } from "@/lib/memory";
import { createClient } from "@/lib/supabase/client";

export type Role = "user" | "assistant";

export type Attachment = {
  key: string;
  name: string;
  mime: string;
  size: number;
};

/** An uploaded file, as the library lists it. */
export type Document = Attachment & {
  created_at: string;
};

export type Conversation = {
  id: string;
  title: string;
  model: string;
  updated_at: string;
};

export type Message = {
  id: string;
  role: Role;
  content: string;
  attachments: Attachment[];
  /** The skill that answered, if one did. Shown above the reply. */
  skill: string | null;
};

// Labels are a UI concern, so the list lives here rather than coming from the
// API. The API validates the id it is given against its own allowlist, so the
// two drifting apart is a clear 422, not a mystery.
export const MODELS = [
  { id: "claude-opus-5-5", label: "Opus 5.5" },
  { id: "claude-sonnet-5-5", label: "Sonnet 5.5" },
  { id: "claude-haiku-5-5", label: "Haiku 5.5" },
] as const;

export const DEFAULT_MODEL = MODELS[0].id;

// Conversations and messages are read and written straight from the browser.
// Row-level security scopes every query to the signed-in user, so none of this
// needs a backend route; the API only streams replies and signs upload URLs.

export async function listConversations(): Promise<Conversation[]> {
  const { data, error } = await createClient()
    .from("conversations")
    .select("id, title, model, updated_at")
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data;
}

export async function getConversation(id: string): Promise<Conversation> {
  const { data, error } = await createClient()
    .from("conversations")
    .select("id, title, model, updated_at")
    .eq("id", id)
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function setModel(id: string, model: string): Promise<void> {
  const { error } = await createClient()
    .from("conversations")
    .update({ model })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function listMessages(conversationId: string): Promise<Message[]> {
  const { data, error } = await createClient()
    .from("messages")
    .select("id, role, content, attachments, skill")
    .eq("conversation_id", conversationId)
    .order("created_at");
  if (error) throw new Error(error.message);
  return data;
}

export async function addMessage(
  conversationId: string,
  role: Role,
  content: string,
  attachments: Attachment[] = [],
  skill: string | null = null,
): Promise<void> {
  const { error } = await createClient()
    .from("messages")
    .insert({ conversation_id: conversationId, role, content, attachments, skill });
  if (error) throw new Error(error.message);

  // Episodic memory, written here because this is the one place a user message
  // is stored. Best-effort: a missing event costs a gap in history, and
  // failing the send over it would cost the message.
  if (role === "user" && content.trim()) {
    recordEvent("message", content, conversationId).catch(() => {});
  }
}

// A title from the first message, rather than a second model call for it.
function titleFrom(text: string, attachments: Attachment[]): string {
  const line = text.trim().split("\n", 1)[0] || attachments[0]?.name || "New chat";
  return line.length > 60 ? `${line.slice(0, 60)}…` : line;
}

export async function startConversation(
  firstMessage: string,
  model: string,
  attachments: Attachment[] = [],
  skill: string | null = null,
): Promise<string> {
  const { data, error } = await createClient()
    .from("conversations")
    .insert({ title: titleFrom(firstMessage, attachments), model })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  await addMessage(data.id, "user", firstMessage, attachments, skill);
  return data.id;
}

export async function listDocuments(): Promise<Document[]> {
  const { data, error } = await createClient()
    .from("documents")
    .select("key, name, mime, size, created_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data;
}

async function authHeader(): Promise<Record<string, string>> {
  const {
    data: { session },
  } = await createClient().auth.getSession();
  return { Authorization: `Bearer ${session?.access_token ?? ""}` };
}

/** Uploads straight to object storage; the bytes never pass through the API. */
export async function uploadFile(file: File): Promise<Attachment> {
  const mime = file.type || "application/octet-stream";

  const signed = await fetch("/api/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({ filename: file.name, content_type: mime }),
  });
  if (!signed.ok) throw new Error(`Could not start upload (${signed.status})`);
  const { url, fields, key } = await signed.json();

  // A presigned POST carries its conditions in these fields, and the file has
  // to come last or S3 rejects the form.
  const form = new FormData();
  for (const [name, value] of Object.entries(fields as Record<string, string>)) {
    form.append(name, value);
  }
  form.append("file", file);

  const upload = await fetch(url, { method: "POST", body: form });
  if (!upload.ok) {
    throw new Error(
      upload.status === 403
        ? `"${file.name}" is too large to upload.`
        : `Upload of "${file.name}" failed (${upload.status})`,
    );
  }

  const attachment = { key, name: file.name, mime, size: file.size };

  // Record it before indexing: the library lists what the user owns, and a
  // file that is in the bucket but in no table is one they cannot find again.
  const { error } = await createClient().from("documents").insert(attachment);
  if (error) throw new Error(error.message);

  recordEvent("upload", file.name, key).catch(() => {});

  // Queue it for the search index. Nothing waits on this: the file is sent
  // whole to the model in this conversation either way, and indexing only
  // changes what the conversations after this one can find.
  fetch("/api/documents", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({ key, name: file.name, mime }),
  }).catch(() => {});

  return attachment;
}

export async function downloadUrl(key: string): Promise<string> {
  const res = await fetch(`/api/uploads/download?key=${encodeURIComponent(key)}`, {
    headers: await authHeader(),
  });
  if (!res.ok) throw new Error(`Could not open the file (${res.status})`);
  return (await res.json()).url;
}

/**
 * Streams a reply, calling `onText` with the text so far.
 *
 * Resolves to the whole reply and the skill that produced it. The skill arrives
 * as a header rather than in the body, so the thread can say which skill is
 * being used before the first token of the answer lands.
 */
export async function streamReply(
  messages: Pick<Message, "role" | "content" | "attachments">[],
  model: string,
  onText: (soFar: string) => void,
  skill: string | null = null,
  onSkill?: (name: string) => void,
): Promise<{ text: string; skill: string | null }> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({ messages, model, skill }),
  });
  if (!response.ok || !response.body) {
    const detail = await response
      .json()
      .then((body) => body?.detail)
      .catch(() => null);
    throw new Error(detail ?? `Chat API returned ${response.status}`);
  }

  const header = response.headers.get("X-Skill");
  const used = header ? decodeURIComponent(header) : null;
  if (used) onSkill?.(used);

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let full = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return { text: full, skill: used };
    full += value;
    onText(full);
  }
}

/** Keeps whatever one exchange said durably about the user. Fire and forget. */
export async function remember(user: string, assistant: string): Promise<void> {
  await fetch("/api/memory", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({ user, assistant }),
  });
}
