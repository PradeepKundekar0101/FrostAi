# Graph Report - frostai  (2026-12-13)

## Corpus Check
- 58 files · ~33,936 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 12 file(s) not represented in the graph (top: (none) 6, .example 3, .ico 2)

## Summary
- 650 nodes · 1212 edges · 36 communities (26 shown, 10 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 21 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `22fa9494`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- test_memory.py
- chat.ts
- main.py
- createClient
- attachments.py
- ref_next
- app/package.json
- has_documents
- app/page.tsx
- compilerOptions
- schema.sql
- compilerOptions
- test_retrieval.py
- components.json
- minio
- landing/package.json
- search
- CountingQdrant
- attachments.py
- FakeVoyage
- app/eslint.config.mjs
- passages_as_text
- dependencies
- scripts
- allowBuilds
- allowBuilds
- index_document
- clsx
- cn@^0.5.2
- frostai
- next@16.5.0
- radix-ui
- react-markdown
- @supabase/supabase-js
- tailwind-merge
- chunk

## God Nodes (most connected - your core abstractions)
1. `createClient()` - 27 edges
2. `Composer()` - 19 edges
3. `search()` - 17 edges
4. `blocks_for()` - 16 edges
5. `compilerOptions` - 16 edges
6. `compilerOptions` - 16 edges
7. `FakeClient` - 15 edges
8. `plan()` - 14 edges
9. `Conversation()` - 13 edges
10. `recall()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `Composer()` --indirect_call--> `listSkills()`  [INFERRED]
  app/src/components/composer.tsx → app/src/lib/memory.ts
- `ConversationPage()` --calls--> `Conversation()`  [EXTRACTED]
  app/src/app/(chat)/c/[id]/page.tsx → app/src/app/(chat)/c/[id]/conversation.tsx
- `send()` --calls--> `addMessage()`  [EXTRACTED]
  app/src/app/(chat)/c/[id]/conversation.tsx → app/src/lib/chat.ts
- `changeModel()` --calls--> `setModel()`  [EXTRACTED]
  app/src/app/(chat)/c/[id]/conversation.tsx → app/src/lib/chat.ts
- `signOut()` --calls--> `createClient()`  [EXTRACTED]
  app/src/app/(chat)/layout.tsx → app/src/lib/supabase/client.ts

## Import Cycles
- None detected.

## Communities (36 total, 10 thin omitted)

### Community 0 - "test_memory.py"
Cohesion: 0.05
Nodes (39): add_memories(), _day_after(), events(), _get(), _headers(), memories(), skills(), system_prompt() (+31 more)

### Community 1 - "chat.ts"
Cohesion: 0.07
Nodes (58): Bubble(), Conversation(), changeModel(), send(), ConversationPage(), Card(), open(), isMedia() (+50 more)

### Community 2 - "main.py"
Cohesion: 0.10
Nodes (10): anthropic_client(), Attachment, build_messages(), chat(), tokens(), ChatMessage, ChatRequest, current_user() (+2 more)

### Community 3 - "createClient"
Cohesion: 0.11
Nodes (32): ChatLayout(), signOut(), BLANK, Memories(), Section(), SettingsPage(), SkillForm(), Skills() (+24 more)

### Community 4 - "attachments.py"
Cohesion: 0.15
Nodes (16): blocks_for(), key_for(), owned_by(), safe_name(), test_a_broken_spreadsheet_does_not_raise(), test_another_users_prefix_is_not_owned(), test_audio_and_video_say_they_cannot_be_read(), test_bytes_that_are_not_text_are_described_instead() (+8 more)

### Community 5 - "ref_next"
Cohesion: 0.08
Nodes (18): nextConfig, @supabase/ssr@^0.12.7, GET(), geistMono, geistSans, metadata, RootLayout(), Providers() (+10 more)

### Community 6 - "app/package.json"
Cohesion: 0.13
Nodes (21): devDependencies, eslint@^10, eslint-config-next@16.5.0, tailwindcss@4.3.3, @tailwindcss/turbopack@4.3.3, @types/node@^20, @types/react@^19, @types/react-dom@^19 (+13 more)

### Community 7 - "has_documents"
Cohesion: 0.15
Nodes (13): client(), _embed(), embed_dim(), ensure_collection(), has_documents(), index(), voyage(), test_a_user_with_documents_is() (+5 more)

### Community 8 - "app/page.tsx"
Cohesion: 0.06
Nodes (51): AsciiVeil(), grain(), BlowText(), BODY, COLOR, EYES, FEET, MEMORIES (+43 more)

### Community 9 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 10 - "schema.sql"
Cohesion: 0.20
Nodes (16): conversations_user_updated_idx, documents_user_created_idx, events_summary_idx, events_user_occurred_idx, memories_user_idx, messages_conversation_created_idx, messages_touch_conversation, public.conversations (+8 more)

### Community 11 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 12 - "test_retrieval.py"
Cohesion: 0.21
Nodes (10): _pdf_to_text(), text_for_index(), point_id(), test_a_pdf_that_cannot_be_parsed_is_skipped_not_raised(), test_images_and_media_are_not_indexed(), test_point_id_differs_per_chunk_and_per_file(), test_point_id_is_stable_so_reindexing_replaces(), test_spreadsheet_becomes_csv() (+2 more)

### Community 13 - "components.json"
Cohesion: 0.11
Nodes (17): aliases, components, hooks, lib, ui, utils, iconLibrary, rsc (+9 more)

### Community 14 - "minio"
Cohesion: 0.11
Nodes (17): MINIO_API_CORS_ALLOW_ORIGIN, MINIO_ROOT_PASSWORD, MINIO_ROOT_USER, command, environment, image, ports, volumes (+9 more)

### Community 15 - "landing/package.json"
Cohesion: 0.07
Nodes (35): dependencies, next@16.5.0, react@19.3.1, react-dom@19.3.1, @tanstack/react-query@^5.108.4, devDependencies, eslint@^10, eslint-config-next@16.5.0 (+27 more)

### Community 16 - "search"
Cohesion: 0.26
Nodes (10): search(), FakePoint, test_a_question_matching_nothing_returns_nothing(), test_attached_files_are_excluded_from_results(), test_blank_question_never_reaches_the_store(), test_disabled_retrieval_is_silent(), test_every_query_is_scoped_to_the_caller(), test_nothing_attached_means_no_exclusion() (+2 more)

### Community 17 - "CountingQdrant"
Cohesion: 0.18
Nodes (6): CountingQdrant, FakeQdrant, gated(), install(), wired(), install()

### Community 18 - "attachments.py"
Cohesion: 0.11
Nodes (7): client(), ensure_bucket(), _excerpt(), fetch(), presign_download(), presign_upload(), _sheet_to_csv()

### Community 21 - "passages_as_text"
Cohesion: 0.29
Nodes (4): run_search(), passages_as_text(), test_no_passages_says_so_rather_than_returning_empty(), test_passages_name_each_source()

### Community 22 - "dependencies"
Cohesion: 0.12
Nodes (16): dependencies, lucide-react@^1.88.0, @radix-ui/react-separator@^1.2.2, react@19.3.1, react-dom@19.3.1, remark-breaks@^4.0.0, remark-gfm@^4.0.1, @tanstack/react-query@^5.108.4 (+8 more)

### Community 23 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, start

### Community 24 - "allowBuilds"
Cohesion: 0.50
Nodes (3): allowBuilds, sharp, unrs-resolver

### Community 25 - "allowBuilds"
Cohesion: 0.50
Nodes (3): allowBuilds, sharp, unrs-resolver

### Community 26 - "index_document"
Cohesion: 0.15
Nodes (10): enabled(), create_upload(), download_url(), ExtractRequest, health(), index_document(), me(), remember() (+2 more)

### Community 35 - "chunk"
Cohesion: 0.20
Nodes (8): chunk(), _pack(), test_chunk_count_is_capped(), test_chunks_overlap_so_a_boundary_sentence_stays_whole(), test_empty_text_yields_nothing(), test_one_giant_paragraph_is_cut_on_length(), test_paragraphs_pack_into_windows(), test_short_text_is_one_chunk()

## Knowledge Gaps
- **1 isolated node(s):** `frostai`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 203 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `lucide-react` connect `createClient` to `chat.ts`, `app/package.json`, `dependencies`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **What connects `frostai` to the rest of the system?**
  _1 weakly-connected nodes found - possible missing edges._
- **Should `test_memory.py` be split into smaller, more focused modules?**
  _Cohesion score 0.053923541247484906 - nodes in this community are weakly interconnected._
- **Why does `createClient()` connect `createClient` to `chat.ts`?**
  _High betweenness centrality (0.009) - this node is a cross-community bridge._
- **Should `chat.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06925418569254185 - nodes in this community are weakly interconnected._
- **Why does `recall()` connect `test_memory.py` to `main.py`, `index_document`?**
  _High betweenness centrality (0.009) - this node is a cross-community bridge._
- **Should `main.py` be split into smaller, more focused modules?**
  _Cohesion score 0.09852216748768473 - nodes in this community are weakly interconnected._