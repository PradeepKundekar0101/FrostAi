-- Chat storage for frostai. Run it once in the Supabase SQL editor.
--
-- The browser reads and writes these tables directly through supabase-js, so
-- row-level security is the whole authorization story: every row carries the
-- owner's id and every policy compares it to auth.uid().

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  -- Which Claude answers in this conversation. Deliberately unconstrained:
  -- a check constraint would need a migration every time a model ships. The
  -- API validates it against an allowlist instead.
  model text not null default 'claude-opus-5-5',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  -- Uploaded files, as [{key, name, mime, size}]. A column rather than its own
  -- table: they are written and read with the message, never on their own, so a
  -- table would add a second insert, a second policy and orphan rows for
  -- nothing. The bytes live in object storage; `key` points at them.
  attachments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists conversations_user_updated_idx
  on public.conversations (user_id, updated_at desc);
create index if not exists messages_conversation_created_idx
  on public.messages (conversation_id, created_at);

alter table public.conversations enable row level security;
alter table public.messages enable row level security;

-- One policy per table: a row belongs to exactly one user, who may do anything
-- with it and nothing with anyone else's.
drop policy if exists conversations_own on public.conversations;
create policy conversations_own on public.conversations
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Messages also have to land in a conversation the caller owns, or a crafted
-- insert could attach a row to someone else's thread.
drop policy if exists messages_own on public.messages;
create policy messages_own on public.messages
  for all to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  );

-- Orders the sidebar by activity without the client writing to two tables.
create or replace function public.touch_conversation() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  update public.conversations set updated_at = now() where id = new.conversation_id;
  return new;
end;
$$;

create or replace trigger messages_touch_conversation
  after insert on public.messages
  for each row execute function public.touch_conversation();

-- PostgREST exposes every function in `public` as an RPC endpoint, and this one
-- is security definer. A trigger runs as the table owner whatever the grants
-- say, so nobody needs to be able to call it.
revoke execute on function public.touch_conversation() from public, anon, authenticated;

-- Every file the user has uploaded, whether or not it is attached to a chat.
-- The attachments column on `messages` records what a given message carried;
-- this records what the user owns, which is what the library lists and what
-- the search index holds. The bytes live in object storage; `key` points at
-- them.
create table if not exists public.documents (
  key text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  mime text not null,
  size bigint not null,
  created_at timestamptz not null default now()
);

create index if not exists documents_user_created_idx
  on public.documents (user_id, created_at desc);

alter table public.documents enable row level security;

drop policy if exists documents_own on public.documents;
create policy documents_own on public.documents
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Memory, in three kinds, plus the one setting that is not a conversation's.
--
-- All four tables are read and written from the browser under the same
-- one-policy-per-table rule as the rest. The API reads them too, with the
-- service role key, which is why `api/db.py` filters every query on the user
-- id out of the caller's verified token: the service role bypasses RLS, so
-- that filter is the whole boundary on the API's side.

-- Semantic memory: what the assistant knows about you, in short sentences the
-- user can read and delete. Small on purpose - every row goes into the system
-- prompt, so there is nothing to retrieve from.
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  -- The fact itself, as one sentence. Unique per user so the extractor can
  -- re-propose the same thing every turn without the list growing.
  fact text not null,
  created_at timestamptz not null default now(),
  unique (user_id, fact)
);

-- Procedural memory: a named instruction the model follows when the task calls
-- for it. `instructions` is the body the model is given; `description` is what
-- the picker and the model read to decide whether it applies.
create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  description text not null,
  instructions text not null,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- Episodic memory: what you did, when. One row per user message and per
-- upload, written by the browser alongside the thing it describes. Answering
-- "the documents from last week that mentioned X" is a date range over this
-- table and a text search inside it, which is why both columns are indexed.
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('message', 'upload')),
  -- What happened, in the user's own words: the message they sent or the name
  -- of the file they uploaded.
  summary text not null,
  -- The conversation or object key it refers to, so an answer can link to it.
  ref text,
  occurred_at timestamptz not null default now()
);

-- One row per user. A table rather than columns on auth.users, which is
-- Supabase's and should not be written to.
create table if not exists public.settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  -- Added to the assistant's own instructions, never a replacement for them.
  system_prompt text not null default ''
);

create index if not exists memories_user_idx on public.memories (user_id, created_at desc);
create index if not exists skills_user_idx on public.skills (user_id, name);
create index if not exists events_user_occurred_idx on public.events (user_id, occurred_at desc);
-- Trigram, not full text: "refund" has to match "refunded" and "Refunds.pdf",
-- and these summaries are short enough that there is no ranking to do.
-- In `extensions`, where Supabase keeps them, rather than beside our own
-- tables in `public`; the operator class is therefore schema-qualified too.
create extension if not exists pg_trgm with schema extensions;
create index if not exists events_summary_idx
  on public.events using gin (summary extensions.gin_trgm_ops);

alter table public.memories enable row level security;
alter table public.skills enable row level security;
alter table public.events enable row level security;
alter table public.settings enable row level security;

drop policy if exists memories_own on public.memories;
create policy memories_own on public.memories
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists skills_own on public.skills;
create policy skills_own on public.skills
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists events_own on public.events;
create policy events_own on public.events
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists settings_own on public.settings;
create policy settings_own on public.settings
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Which skill answered, so the notice in the thread survives a reload. A
-- column rather than a join: it is read with the message and never alone.
alter table public.messages add column if not exists skill text;
