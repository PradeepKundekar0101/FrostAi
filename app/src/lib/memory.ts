import { createClient } from "@/lib/supabase/client";

/** A fact the assistant has learned about you. */
export type Memory = {
  id: string;
  fact: string;
  created_at: string;
};

/** A named instruction the model follows when the task calls for it. */
export type Skill = {
  id: string;
  name: string;
  description: string;
  instructions: string;
};

// Settings, memories and skills are read and written straight from the browser
// like everything else here; row-level security scopes them. The API reads the
// same rows with its own key to build the system prompt, because that has to
// happen before the first token of a reply.

export async function getSystemPrompt(): Promise<string> {
  const { data, error } = await createClient()
    .from("settings")
    .select("system_prompt")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.system_prompt ?? "";
}

export async function setSystemPrompt(systemPrompt: string): Promise<void> {
  // Upsert, because the row is created by whoever first opens Settings rather
  // than by a trigger on sign-up.
  const { error } = await createClient()
    .from("settings")
    .upsert({ system_prompt: systemPrompt }, { onConflict: "user_id" });
  if (error) throw new Error(error.message);
}

export async function listMemories(): Promise<Memory[]> {
  const { data, error } = await createClient()
    .from("memories")
    .select("id, fact, created_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data;
}

export async function forget(id: string): Promise<void> {
  const { error } = await createClient().from("memories").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function listSkills(): Promise<Skill[]> {
  const { data, error } = await createClient()
    .from("skills")
    .select("id, name, description, instructions")
    .order("name");
  if (error) throw new Error(error.message);
  return data;
}

export async function saveSkill(skill: Omit<Skill, "id"> & { id?: string }) {
  const client = createClient();
  const { id, ...fields } = skill;
  const { error } = id
    ? await client.from("skills").update(fields).eq("id", id)
    : await client.from("skills").insert(fields);
  if (error) throw new Error(error.message);
}

export async function deleteSkill(id: string): Promise<void> {
  const { error } = await createClient().from("skills").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/** One row per thing you did, which is what makes "last week" answerable. */
export async function recordEvent(
  kind: "message" | "upload",
  summary: string,
  ref: string | null = null,
): Promise<void> {
  // Deliberately not awaited by its callers: a lost event costs a gap in
  // history, and blocking a send on it would cost the send.
  await createClient().from("events").insert({ kind, summary: summary.slice(0, 500), ref });
}
