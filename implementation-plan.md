# Gemini Test Case Generator – Implementation Plan

> Status: Phase 2 – Client Experience (Foundation completed ✅)

## 1. Foundation & Environment
- [x] Confirm project scaffolding (Node.js tooling, package scripts, and planned Next.js app directory) and baseline lint/test scaffolding requirements.
- [x] Configure `.env.local` template with `GEMINI_API_KEY`, `UPLOAD_BUCKET`, `TMP_DIR`, and store identifiers; add validation to fail fast when missing (`.env.example` + `scripts/validate-env.js`).
- [x] Stand up shared dev File Search Store helper (script to create/find by display name) and document cleanup cadence to stay under the 10-store cap (`scripts/file-search-store.js` lifecycle commands).
## 2. Client Experience
- [x] Scaffold Next.js App Router project (TypeScript, Tailwind, ESLint/Prettier) with shared UI primitives for cards, input controls, and layout.
- [x] Build upload surface:
  - [x] Drag-and-drop multi-file zone with validation (size cap, MIME filter, checksum logging).
  - [x] Prompt editor with guided default text plus fully freeform entry (presets removed).
  - [x] Removal controls + CTA gating while uploads/ingestion complete.
- [x] Define typed client-side models (prompt drafts, upload artifacts, streamed test case cards) with Zod validators reused by API routes.
- [x] Results view:
  - [x] Streaming response panel with schema-validated cards.
  - [x] Filters for priority/risk, CSV/JSON export, copy-to-clipboard for Jira.
  - [x] Indicators for source document citations (per grounding metadata).
  - [x] Hide or summarize the verbose live preview once cards have streamed in.

## 3. Upload Pipeline
- [x] Direct-to-File Search ingestion path:
  - [x] Validate uploads server-side (size + File Search MIME allowlist) and persist to temp storage.
  - [x] Stream stored files to Gemini File Search without bespoke extraction or chunking steps.
  - [x] Track ingestion attempts + document references inside the upload ledger for later prompts.
- [x] Temporary storage flow:
  - [x] Upload → sanitized temp directory via Next.js API route + metadata ledger.
  - [x] Enqueue File Search ingestion job.
  - [x] Persist ingestion queue state with durable storage, retries, and metrics so restarts do not drop work.

## 4. Gemini File Search Integration
- [x] `lib/gemini.ts` client wrapper:
  - [x] Helpers for `fileSearchStores.create`, `list`, `uploadToFileSearchStore`, `documents.list`, `documents.delete`, `delete`.
  - [x] Polling abstraction for long-running upload/index operations.
  - [x] Upload + polling helper is centralized in `lib/gemini.ts` and consumed by `lib/server/file-search.ts`; remaining lifecycle helpers still pending.
- [x] Store lifecycle service:
  - [x] Idempotent “create or find by displayName”.
  - [x] TTL cleanup job (`scripts/file-search-ttl.ts`) to stay within quota.
- [x] Document maintenance utilities for delete/update workflows (server helper + `scripts/file-search-documents.ts` for list/delete).

## 5. Test Case Generation Service
- [x] API route (e.g., `app/api/generate/route.ts`) that:
  - Validates request payload (prompt, file references, optional metadata filters).
  - Ensures files are ingested and ready before calling Gemini.
  - Calls `gemini-2.5-flash` with `fileSearch` tool configuration, metadata filters, and `thinkingConfig`.
  - Streams response chunks to the client, enforcing schema validation and JSON card assembly.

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
- [x] Unit tests for the upload pipeline, Gemini client wrapper, schema validators (initial coverage added for ingestion queue helpers, generation schema parsing, and React surfaces; continue expanding breadth).
- [x] Integration tests mocking Gemini SDK (file ingestion + generation) to verify API route behavior.
- [x] E2E test: upload sample files → expect grounded cases with citations → export artifact.
- [ ] Performance smoke to measure upload + indexing throughput under concurrent docs.
- [x] Expand automated tests covering the in-memory ingestion queue and streaming generation flow.

## 9. Documentation & Launch Prep
- [x] Update README sections as code solidifies (env setup, File Search procedures, pricing reminders).
- [x] Author runbooks: store maintenance, quota cleanup, rotating API keys.
- [x] Prepare demo script highlighting: upload, generation, follow-up question, export.
