# Gemini Test Case Generator – Implementation Plan

> Status: Phase 2 – Client Experience (Foundation completed ✅)

## 1. Foundation & Environment
- [x] Confirm project scaffolding (Node.js tooling, package scripts, and planned Next.js app directory) and baseline lint/test scaffolding requirements.
- [x] Configure `.env.local` template with `GEMINI_API_KEY`, `UPLOAD_BUCKET`, `TMP_DIR`, and store identifiers; add validation to fail fast when missing (`.env.example` + `scripts/validate-env.js`).
- [x] Stand up shared dev File Search Store helper (script to create/find by display name) and document cleanup cadence to stay under the 10-store cap (`scripts/file-search-store.js` lifecycle commands).
## 2. Client Experience
- [x] Scaffold Next.js App Router project (TypeScript, Tailwind, ESLint/Prettier) with shared UI primitives for cards, input controls, and layout.
- [ ] Build upload surface:
  - [x] Drag-and-drop multi-file zone with validation (size cap, MIME filter, checksum logging).
  - [x] Prompt editor with guided default text plus fully freeform entry (presets removed).
  - [x] Follow-up composer that shows conversation history + citations.
- [x] Define typed client-side models (prompt drafts, upload artifacts, streamed test case cards) with Zod validators reused by API routes.
- [ ] Results view:
  - [x] Streaming response panel with schema-validated cards.
  - [x] Filters for priority/risk, CSV/JSON export, copy-to-clipboard for Jira.
  - [x] Indicators for source document citations (per grounding metadata).
  - [x] Hide or summarize the verbose live preview once cards have streamed in.

## 3. Document Processing Pipeline
- [x] Implement `lib/doc-processing/`:
  - [x] Text extraction adapters (PDF, DOCX, Markdown) with consistent normalization.
  - [x] Optional chunking helpers (configurable `maxTokensPerChunk`, `maxOverlapTokens`).
  - [x] Metadata tagging (doc type, version, checksum) for later filtering.
- [ ] Temporary storage flow:
  - [x] Upload → sanitized temp directory via Next.js API route + metadata ledger.
  - [x] Enqueue File Search ingestion job.
  - [x] Persist ingestion queue state with durable storage, retries, and metrics so restarts do not drop work.

## 4. Gemini File Search Integration
- [ ] `lib/gemini.ts` client wrapper:
  - Helpers for `fileSearchStores.create`, `list`, `uploadToFileSearchStore`, `documents.list`, `documents.delete`, `delete`.
  - Polling abstraction for long-running upload/index operations.
  - [x] Upload + polling helper is available via `lib/server/file-search.ts`; remaining lifecycle helpers still pending.
- [ ] Store lifecycle service:
  - Idempotent “create or find by displayName”.
  - TTL cleanup job (script under `scripts/`) to stay within quota.
- [ ] Document maintenance utilities for delete/update workflows.

## 5. Test Case Generation Service
- [x] API route (e.g., `app/api/generate/route.ts`) that:
  - Validates request payload (prompt, file references, optional metadata filters).
  - Ensures files are ingested and ready before calling Gemini.
  - Calls `gemini-2.5-flash` with `fileSearch` tool configuration, metadata filters, and `thinkingConfig`.
  - Streams response chunks to the client, enforcing schema validation and JSON card assembly.
- [ ] Follow-up orchestration:
  - Persist short conversation transcript + store metadata.
  - Rebuild prompts with previous turns, thinking budget, and metadata filters (e.g., `doc_type="manual"`).

## 6. Observability & Controls
- [ ] Capture usage metrics: prompt/response token counts, thinking tokens, cached tokens, File Search operations, latency percentiles.
- [ ] Alerting/limits: circuit breakers on store size, upload concurrency, and per-session spending.
- [ ] Admin dashboard or log events for auditing (who uploaded which doc, which store, when generation ran).

## 7. Security & Compliance
- [ ] Harden upload path (malware scan hook, MIME validation, redaction helpers).
- [ ] Encrypt temp storage + enforce IAM on File Search store access.
- [ ] Implement auth/session layer (basic token/NextAuth now; document path to SSO later).
- [ ] Logging & retention policy for documents and generation outputs.

## 8. Testing Strategy
- [x] Unit tests for doc-processing utilities, Gemini client wrapper, schema validators (initial coverage added for ingestion queue helpers, generation schema parsing, and React surfaces; continue expanding breadth).
- [ ] Integration tests mocking Gemini SDK (file ingestion + generation) to verify API route behavior.
- [ ] E2E test: upload sample files → expect grounded cases with citations → export artifact.
- [ ] Performance smoke to measure upload + indexing throughput under concurrent docs.
- [ ] Expand automated tests covering the in-memory ingestion queue and streaming generation flow.

## 9. Documentation & Launch Prep
- [ ] Update README sections as code solidifies (env setup, File Search procedures, pricing reminders).
- [ ] Author runbooks: store maintenance, quota cleanup, rotating API keys.
- [ ] Prepare demo script highlighting: upload, generation, follow-up question, export.
