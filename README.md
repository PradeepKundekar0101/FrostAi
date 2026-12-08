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

### Why there is no retrieval

Uploaded documents are sent to the model whole, with prompt caching, rather than chunked into a vector store.
A conversation's attachments are far smaller than a 1M-token context, and retrieval would lose exactly what people ask for: summarising a whole document, comparing two sections, noticing what is missing.
Cache reads cost a twentieth of fresh input, so re-sending a document each turn is cheap.

Revisit that when a conversation's attachments stop fitting, when users want to search across documents they did not attach, or when transcripts of long audio arrive.
`build_messages` in `api/main.py` is the one place that would change.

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
