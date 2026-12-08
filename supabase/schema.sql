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
