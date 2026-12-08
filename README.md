# frostai

A FastAPI backend with two Next.js front ends.

## Layout

| Path       | What it is                                  |
| ---------- | ------------------------------------------- |
| `api/`     | FastAPI service, managed with uv            |
| `landing/` | Public landing site, Next.js + TanStack Query |
| `app/`     | Product app, Next.js + TanStack Query        |
| `supabase/` | SQL to run once on the Supabase project     |
| `docker-compose.yml` | MinIO, the local stand-in for S3       |

Each directory is a self-contained project with its own dependencies.
There is no workspace tooling, so install and run them separately.

## Prerequisites

- [uv](https://docs.astral.sh/uv/) for the Python service.
  It installs the Python 3.12 toolchain the backend needs, so no system Python is required.
- Node.js 20.9 or newer, which is what Next.js 16 requires.
- pnpm for the Next.js projects.

## Running locally

Start all three in separate terminals.

The backend, on port 8000:

```bash
cd api && uv run --env-file .env fastapi dev
```

The landing site, on port 3000:

```bash
cd landing && pnpm install && pnpm dev
```

The app, on port 3001:

```bash
cd app && pnpm install && pnpm dev --port 3001
```

Then open <http://localhost:3000> and <http://localhost:3001>.

## How the app reaches the API

`app/` proxies `/api/*` to the backend through a rewrite in `next.config.ts`.
This keeps browser requests same-origin, so the backend needs no CORS configuration.
Client components fetch `/api/health` and friends as relative paths, and TanStack Query handles caching and retries.

The proxy target comes from `API_URL` and defaults to `http://127.0.0.1:8000`.

Next.js bakes rewrite destinations into the build output rather than reading them at startup.
Set `API_URL` when you build, not only when you run:

```bash
API_URL=https://api.example.com pnpm run build && pnpm start
```

`landing/` has the same TanStack Query provider wired up but does not call the backend yet.

## Authentication

Supabase Auth, with email and password, magic links, and Google.
Sign-in lives entirely in `app/`.
`landing/` stays public and only links across to it.

Copy the example env files and fill in your project's values:

```bash
cp app/.env.example app/.env.local && cp api/.env.example api/.env && cp landing/.env.example landing/.env.local
```

The API also needs `ANTHROPIC_API_KEY` for the chat endpoint.
Everything else keeps working without it; `/chat` answers `503` until it is set.

The publishable key is safe to expose in the browser.
Row-level security, not secrecy, is what keeps your data private.

### How a request is authorized

`app/src/proxy.ts` runs before every page.
It refreshes the Supabase session, writes the rotated cookies back, and sends signed-out visitors to `/login`.
Paths under `/api` are left out of its matcher, so the backend answers them with `401` JSON instead of an HTML redirect.

The browser sends the access token to the backend as a bearer header.
`api/main.py` verifies it against the project's public JWKS, so the backend needs no secret and picks up key rotation on its own.
Add the `CurrentUser` dependency to any route that should require a signed-in caller:

```python
@app.get("/me")
def me(user: CurrentUser):
    return {"user_id": user["sub"]}
```

### Supabase project setup

Already configured on the project in `app/.env.local`:

- Site URL is `http://localhost:3001`, and `http://localhost:3001/**` is in the redirect allow list.
- Email sign-in is enabled, with email confirmation required.

Still to do, because it needs credentials from Google:

- Create an OAuth client in the Google Cloud console, with
  `https://<project-ref>.supabase.co/auth/v1/callback` as its authorized redirect URI.
- Paste its client ID and secret into Authentication, Sign In / Providers, Google, and enable the provider.

Until that is done the Google button returns a "provider is not enabled" error.
Email and password and magic links work already.

Confirmation and magic link emails go through Supabase's shared SMTP on the free plan.
It only delivers to addresses on the project's team and is rate limited to a handful of messages per hour.
Configure your own SMTP before letting real users sign up.

When you deploy, add the production origin to the redirect allow list and update the Site URL.

## Chat

`app/` is a chat client: a sidebar of past conversations, and a thread you can keep talking in.

Conversations and messages live in two Supabase tables.
Run `supabase/schema.sql` once in the project's SQL editor to create them.
It also sets up row-level security, which is the only thing scoping rows to their owner:
the browser reads and writes those tables directly through `supabase-js`, with no backend route in between.

The backend owns one thing, in `api/main.py`:
`POST /chat` takes a transcript and streams Claude's reply back as plain text.
It stores nothing.
The browser writes the user's message before the request and the assistant's message after the stream ends.

Replies are driven by a single rule in `app/src/app/(chat)/c/[id]/conversation.tsx`:
if the last stored message in a conversation is the user's, it still needs an answer.
So sending a message is just an insert, and a reply cut short by a reload or a closed tab resumes on the next visit.

Replies render as Markdown through `react-markdown`, styled by the `.markdown` rules in `app/src/app/globals.css`.
Raw HTML is not rendered, which is `react-markdown`'s default and what keeps model output from injecting markup.
Your own messages are shown exactly as typed.

One deliberate omission: there is no way to rename or delete a conversation yet.

### Models

The picker in the composer chooses between Opus 5.5, Sonnet 5.5 and Haiku 5.5.
The choice is stored on the conversation, so each thread keeps the model it was started with until you change it.
`api/main.py` validates the id against an allowlist, because it goes straight into a billed API call.

### Uploads

Files go from the browser to object storage directly, using a presigned form the API signs.
The bytes never pass through FastAPI, and the form carries a content-length condition, which is the only way to cap the size of an upload the server never sees.

Every object key is `u/<user-id>/<uuid>/<filename>`, so the key carries its owner.
That is what authorizes a later request: the API compares the prefix with the caller's token and needs no database lookup.
Attachments are stored as JSON on the message row rather than in their own table, since they are always written and read together with the message.

What the model is shown depends on the type: images and PDFs go in natively, spreadsheets are converted to CSV, and anything that decodes as UTF-8 goes in as text.
Audio and video are stored and shown in the thread, but Claude cannot read either, so they go in as a note saying so.
Transcription would be the way to change that.

Start MinIO from the repo root:

```bash
docker compose up -d
```

The console is at <http://localhost:9001>, with `minioadmin` / `minioadmin`.
The API creates the bucket on first upload, but only when `S3_ENDPOINT_URL` is set: a production bucket belongs to whoever owns the infrastructure, and those credentials should not be able to create one.

The image is Chainguard's rather than `minio/minio`, because MinIO's own images left Docker Hub and quay.io now wants a login for them.
Any S3-compatible server works, which is the point of keeping the client plain boto3.

To move to real S3, drop `S3_ENDPOINT_URL`, set `S3_REGION`, and let an IAM role supply the credentials.
No code changes.

### Retrieval

Two paths reach the model, and which one applies depends on whether you attached the file to the conversation you are in.

A file attached to the current message is sent **whole**, as described above.
That is the precise path: no chunk boundaries, no retrieval step that can miss, and it answers the questions retrieval is worst at, like summarising a document or noticing what is absent from it.

Everything you have ever uploaded is also **searchable** from any later conversation, which is what retrieval is for.
That path is a tool, `search_documents`, and the model decides when to reach for it.

**Routing** is two gates, and neither one is a classifier.

The first is free and cannot be wrong: `has_documents` asks Qdrant whether this user has indexed anything at all, caches the answer for five minutes, and when it is false the tool is simply not offered.
A user who has never uploaded a file pays nothing for retrieval existing.

The second gate is the model's own tool call.
This is strictly better than classifying the message first, for two reasons.
A classifier adds a round trip to every message, including the ones it then routes away from retrieval - so the cheap path gets more expensive, not less, which is backwards.
And a classifier only ever decides *whether*, never *what*: ask "and what about the credentials?" and there is no noun in the message to search on.
The model resolves that against the conversation and writes its own query, which is a thing no router in front of the model can do.

The cost of the tool path, measured against Qdrant Cloud in `eu-west-2`, is about one second: ~300-500ms to embed, ~150-500ms in Qdrant, ~330-520ms to rerank.
Most of that is network. It is paid only on messages where the model actually searches.

The pipeline behind the tool is in `api/retrieval.py`:

1. **Chunk.** Paragraph-aware windows of ~1500 characters with 200 characters of overlap, so a sentence on a boundary stays whole in one of the two.
2. **Embed.** Voyage `voyage-4`, 1024 dimensions. Anthropic has no embeddings endpoint, and Voyage is the provider its [own docs](https://platform.claude.com/docs/en/build-with-claude/embeddings) point to.
3. **Store.** One Qdrant collection holding a dense vector and a BM25 sparse vector per chunk.
4. **Search.** Both retrievers run at once and Qdrant fuses them with Reciprocal Rank Fusion.
5. **Rerank.** Voyage `rerank-2.5` reads the question and the surviving chunks together and orders them properly.
6. **Filter.** Anything the reranker scores below `MIN_RELEVANCE` is dropped, so a search that matches nothing returns nothing rather than the least bad chunk.

Hybrid search is there because the two retrievers fail differently.
BM25 finds the exact token - an error code, a part number, a worker name - that an embedding blurs into its neighbourhood.
Dense search finds the paragraph that answers the question in words the question never used.
RRF merges them by rank rather than score, so a cosine similarity of 0.7 and a BM25 score of 12.4 never have to be put on the same scale.

Qdrant computes the BM25 vectors itself, which needs server 1.15.3 or later.
There is no second search engine to run and no sparse-embedding model to serve.
The sparse config carries `modifier=IDF`, and that is what makes it BM25 rather than raw term frequency: without it a common word weighs as much as a rare identifier.

**Tenancy.** Every point carries a `user_id` and every query filters on it, with `is_tenant=True` on the payload index so Qdrant stores each owner's chunks together.
That filter is built in exactly one function, `search`, because it is the whole boundary between one customer's documents and another's.

The model is told to say which file an answer came from, and the tool result labels every passage with its filename, so "according to runbook.md" is cheap for it to get right.
`MAX_TOOL_TURNS` caps the loop at three searches per message.

**Indexing** happens in the background, triggered by `POST /documents` after an upload finishes.
Nothing in the UI waits for it, because a file attached to the conversation you are in is sent whole regardless; indexing only changes what later conversations can find.
Images, audio and video are not indexed - there is no text in them to embed.
A scanned PDF yields nothing either, and stays unsearchable until something transcribes it.

**Retrieval is optional.** With `QDRANT_URL` or `VOYAGE_API_KEY` unset, `enabled()` is false and the chat runs on attachments alone, exactly as it did before any of this existed.
A vector store that is down costs you a less well-informed answer, not the answer: the call is wrapped and failures fall through.

Start Qdrant locally from the repo root with `docker compose up -d`, or point `QDRANT_URL` at a Qdrant Cloud cluster.
The dashboard is at <http://localhost:6333/dashboard>.

Two things worth knowing before trusting it.
There is no eval set yet, so "did the reranker help?" and "does hybrid beat dense alone on these documents?" are currently unanswered; Qdrant's own benchmarks show fusion losing to dense-only on some datasets, so this is worth measuring rather than assuming.
And deleting a document from object storage does not remove its chunks, because nothing deletes documents yet.

### Memory

Three kinds, and the one thing they have in common is that the user can see and
delete all of it, in Settings.

**Semantic** memory is a list of short facts about the user: what they prefer,
what they are working on, how they want answers written.
After every exchange the browser posts both sides to `POST /memory`, where a
Haiku call pulls out anything durable and stores it.
Re-proposing a fact it already knows is free, because `(user_id, fact)` is
unique, so the extractor never has to be shown what it has said before.
Every fact goes into the system prompt whole.
There is no retrieval step: a dozen sentences are not worth one, and putting
them in verbatim is what makes Settings an honest account of what the model was
told.

**Procedural** memory is skills - a name, a description of when it applies, and
the instructions to follow.
Type `/` in the composer to pick one, or say nothing and `plan` in
`api/memory.py` picks one for you; either way the thread says which skill
answered.
The skill name is stored on both messages, so the notice survives a reload and
so does an interrupted reply's choice of skill.
A skill the user names and a skill the planner guesses are the same code path
with the same source of instructions: the name travels, the body never does, so
`skill` in a chat request cannot be used to inject a prompt.

Skills in `app/src/lib/skill-library.ts` are a starting set, added with one
click.
It is a constant rather than a fetch: a skill is a prompt the model will follow,
so a list of them loaded from somewhere else at runtime is a list of prompts
somebody else controls.

**Episodic** memory is the `events` table - one row per message sent and per
file uploaded, written by the browser beside the thing it describes.
This is what makes "the documents I uploaded last week about refunds"
answerable, and it is why it is a table rather than more vectors: "last week" is
a range no embedding of a question can express.
`plan` reads the date range and the one distinctive word out of the question in
the same call that picks the skill, and `db.events` turns them into a range
filter and a trigram `ilike`.

The custom system prompt in Settings is **added** to the assistant's own
instructions, never a replacement for them.

#### Why the API reads the database

Everything else here is written from the browser under row-level security, and
memory is too.
But the system prompt has to be assembled before the first token of a reply,
and shipping a user's whole memory up with every chat request would put all of
it in a request body on every turn.
So `api/db.py` reads those four tables with the service role key, which bypasses
row-level security.
That makes the tenancy boundary the API's own: every query goes through one
function, `_get`, and every query carries `user_id=eq.<sub>` from the caller's
verified token.
Nothing else in that module builds a URL, for the same reason `retrieval.search`
is the only place a Qdrant filter is built.

Memory is optional in the same way retrieval is.
With `SUPABASE_SERVICE_ROLE_KEY` unset, `db.enabled()` is false and the chat
runs on the base prompt alone, exactly as it did before any of this existed.
A failure reading it costs a less personal answer, not the answer.

#### What is not there yet

Facts are only ever added and deleted, never revised: tell it you have moved to
Berlin and both cities sit in the list until you delete the old one.
Nothing ages out, either, so a long-lived account's prompt grows until someone
prunes it - the 100-row cap in `db.memories` is a ceiling, not a policy.
And the planner is a second model call in front of every message, which buys the
skill choice and the date range at the cost of about a second before the first
token.

## Notes

Browse the dev servers at `localhost`, not `127.0.0.1`.
Next.js treats `127.0.0.1` as a cross-origin host and blocks its own dev resources, which breaks hot reloading and leaves the page unhydrated.
Add `allowedDevOrigins: ['127.0.0.1']` to `next.config.ts` if you need both hostnames.

If `http://localhost:8000` hangs but `http://127.0.0.1:8000` works, something else holds port 8000 on IPv6.
Docker Desktop commonly does this, because `localhost` resolves to `::1` before `127.0.0.1`.
The backend itself is fine in that case, since it binds IPv4 and the app's proxy uses `127.0.0.1`.

To sidestep it entirely, run the backend on another port and point the app at it:

```bash
cd api && uv run fastapi dev --port 8010
```

```bash
cd app && API_URL=http://127.0.0.1:8010 pnpm dev --port 3001
```

Moving or renaming `api/` breaks its virtualenv, because the scripts in `.venv/bin` hardcode absolute paths.
Recreate it with `rm -rf .venv && uv sync`.
