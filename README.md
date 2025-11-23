# Gemini Test Case Generator

AI-assisted web experience for deriving structured test cases from product documentation and ad-hoc prompts. Users open the site, supply a natural language instruction, drag-and-drop requirement docs, and receive suggested test cases generated directly through Google's Gemini API (Gemini 2.5 Flash) using the built-in File Search tool—Google's fully managed RAG system that stores files, chunks them, and injects the most relevant context into each prompt.

## Use Case & Scope
- Designed for QA engineers, SDETs, and product teams who want fast, traceable test ideas without manual planning work.
- Jira access is intentionally out of scope; assume all necessary context is uploaded directly by the user.
- Initial release focuses on single-session uploads, but the architecture is extendable for future persistent knowledge bases or external integrations.

## High-Level Architecture
| Layer | Responsibilities |
| --- | --- |
| **Web Client (Next.js/React)** | Prompt & document upload UI, validation, streaming response viewer, retry/download actions. |
| **API Orchestrator (Next.js API routes / Express)** | Authenticates requests, stores uploads (object storage/S3 or temp disk), creates/locates Gemini File Search Stores, and orchestrates generation calls. |
| **Upload Staging** | Enforces file size/MIME guardrails, stores uploads temporarily, and streams them directly into Gemini File Search (Gemini handles extraction + chunking). |
| **Gemini File Search & Models** | File Search automatically indexes documents (storage + query-time embeddings are free; indexing costs $0.15 per 1M tokens per the pricing guide) and feeds context into `gemini-2.5-flash` (1,048,576-token context, 65,536-token output, thinking budgets). |

### Request Flow
1. User enters a prompt and optionally uploads documents in the browser.
2. Client sends the payload to the backend; if files were provided they are stored securely (temporary bucket or encrypted disk).
3. Backend validates uploads, ensures a File Search Store exists (creates one with `fileSearchStores.create` when needed), and uploads the original files via `uploadToFileSearchStore` so Gemini’s managed pipeline handles chunking before generation.
4. On "Generate Test Cases", backend crafts a structured prompt (formatting guidelines, priority levels, etc.) and calls `gemini-2.5-flash` with a `fileSearch` tool config that points to the store (plus optional metadata filters).
5. Gemini response is normalized into a typed schema (e.g., title, steps, expected result, coverage tags) and streamed back to the UI for display/export.
6. Users can issue follow-up prompts; the backend reuses the existing File Search store references so Gemini stays grounded on the uploaded material while honoring token budgets.

### Model Strategy
- **Generation default**: Use `gemini-2.5-flash` for all first-pass reasoning. The Gemini models guide + pricing tables list a 1,048,576-token input window, 65,536-token output window, and pricing of $0.15 per 1M input tokens, $0.60 per 1M non-thinking output tokens, and $3.50 per 1M thinking tokens, making it ideal for fast iterations with budget control.
- **Thinking budgets**: Set a sensible `thinking_budget` (e.g., 1024 tokens) via `thinking_config` on each `generate_content` call so we can trade accuracy vs. spend and log `response.usage_metadata.thoughts_token_count`.
- **Implicit caching**: Monitor `cached_content_token_count` to see when repeated chunks are served from cache, automatically lowering billable tokens per the 2.5 docs.
- **Fallback path**: Allow power users to switch to `gemini-2.5-pro-preview-06-05` when they need deeper tool use, higher accuracy, or long-running reasoning; both models share the same interface, so the upgrade is a config toggle.

## Key Features
- Drag-and-drop and multi-file uploads covering every MIME type File Search supports (see `filesearch.md`).
- Prompt-only generations when all context lives in the instruction field; uploads are optional.
- Model picker lets you choose between Gemini 2.5 Flash (default), Pro, or Flash Lite per run.
- Managed Gemini File Search stores for uploads, including concurrent ingestion and retention controls with no custom metadata tagging required.
- Structured test case output (JSON + human-readable cards, CSV export).
- Streaming feature summary + objectives plan precede each batch of structured test cards so reviewers see intent before steps.
- Extensible plugin layer for future Jira/xTest integration without blocking the initial release.

## Project Structure (proposed)
```
gemini-tc/
├─ app/                  # Next.js route handlers + API endpoints
├─ components/           # React UI building blocks (upload zone, prompt editor, results table)
├─ lib/
│  ├─ constants/         # Upload/file-search limits, generation defaults, shared config
│  ├─ server/            # Upload ledger, ingestion queue, Gemini client helpers
│  └─ utils/             # Shared helpers for formatting and Gemini responses
├─ public/               # Static assets (logos, sample docs)
├─ scripts/              # Maintenance scripts (File Search store cleanup, sample ingestion)
└─ README.md
```

## Environment & Secrets
- All sensitive values (Gemini API key, temporary storage buckets) live in `.env.local`, which is never committed to git.
- Example starter file:
  ```env
  GEMINI_API_KEY=your-gemini-key
  GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME=qa-testcases-store
  UPLOAD_BUCKET=temp-doc-uploads
  TMP_DIR=/tmp/gemini-tc
  ```
- Client-side code reads only the minimum set of whitelisted `NEXT_PUBLIC_*` variables; the raw Gemini key remains server-side.

## Local Development Workflow
1. **Install dependencies**  
   ```bash
   npm install
   ```
2. **Create `.env.local`** with the values shown above.
3. **Start the dev server**  
   ```bash
   npm dev
   ```  
   This serves both the UI and API routes (Next.js). For Express + Vite setups, start each service separately.
4. **Upload sample docs** from `samples/` or your own files, enter a prompt such as "Generate regression tests for the checkout flow," and click **Generate Test Cases**.
5. **Review outputs** in the test case table; export to JSON/CSV as needed.

## Testing
- `npm run lint` runs ESLint + TypeScript checks.
- `npm test` runs the Vitest suite with coverage.
- `npm run test:e2e` launches Playwright (dev server + Chromium) to exercise the full upload → generate flow using the fixtures under `playwright/fixtures/e2etest`.
- `./run_regression.sh` executes lint, unit tests with coverage enforcement, and Playwright end-to-end tests in one go. The script exports `TMP_DIR` to `.tmp/` automatically so it matches the ingestion queue expectations.

## Runbooks & Demos
- File Search store maintenance, quota cleanup, and API key rotation procedures live under `docs/runbooks/`.
- A ready-to-share demo walkthrough (upload → generate → follow-up/export) is documented in `docs/demo-script.md`.
- Open `/docs` in the running app to view these references with rich formatting.

## Gemini File Search Workflow (Managed RAG)
The Gemini API File Search tool (see “Gemini API File Search: A Web Developer Tutorial”, Nov 7 2025) gives us a managed alternative to hand-rolled RAG. Storage and retrieval-time embeddings are free, and we only pay $0.15 per 1M tokens during the one-time indexing step.

1. **Create or locate a Store**  
   ```ts
   const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
   const fileStoreName = 'qa-testcases-store';
   const createOp = await ai.fileSearchStores.create({ config: { displayName: fileStoreName } });
   // Later sessions can call list() and match on displayName to retrieve createOp.name
   ```
   Stores are capped at 10 per project, so we maintain a shared multi-tenant store per environment and clean it up in CI.

2. **Upload documents concurrently**  
   ```ts
   const docs = fs.readdirSync('docs').map(p => path.join('docs', p));
   await Promise.all(docs.map(async filePath => {
     let op = await ai.fileSearchStores.uploadToFileSearchStore({
       file: filePath,
       fileSearchStoreName: createOp.name,
       config: { displayName: path.basename(filePath) }
     });
     while (!op.done) {
       await new Promise(r => setTimeout(r, 1_000));
       op = await ai.operations.get({ operation: op });
     }
   }));
   ```
   Gemini exposes optional chunking + metadata controls, but this app simply uploads the original files and lets File Search manage extraction/indexing automatically.

3. **Run grounded generation via the File Search tool**  
   ```ts
   const response = await ai.models.generateContent({
     model: 'gemini-2.5-flash',
     contents: 'Generate smoke + regression test cases for payments.',
     config: {
       tools: [{
         fileSearch: {
           fileSearchStoreNames: [createOp.name],
           metadataFilter: 'doc_type="manual"' // optional
         }
       }],
       thinkingConfig: { thinkingBudget: 1024 }
     }
   });
   console.log(response.text);
   ```
   The model automatically retrieves relevant chunks and returns grounding metadata so we can cite source documents in the UI.

4. **Manage documents + stores**  
   - Locate documents by display name using `fileSearchStores.documents.list`.
   - Delete or “update” a document by removing it (`documents.delete` with `force: true`) and uploading a new version.
   - Clean up dev data by deleting the entire store via `fileSearchStores.delete` when an environment is torn down.

5. **Streaming + validation**  
   Stream responses to the UI, enforce schema validation, dedupe overlapping cases, and compute coverage tags before making the output available for export.

## UX Considerations
- Show upload progress, ingestion status, and Gemini call status so users trust the pipeline.
- Provide guardrails (max file size, virus scanning, auto redaction templates).
- Let users edit prompts or regenerate with alternative depth (smoke vs. regression).
- Offer download buttons or copy-to-clipboard for quick ticket creation once Jira integration becomes relevant.

## Security & Compliance
- Temporary storage with automatic TTL cleanup for uploaded docs before they are pushed to Gemini File Search.
- Optional encryption at rest (KMS-managed keys) for the staging bucket plus strict IAM on File Search store access.
- Basic auth/session tokens until SSO/OIDC is required.
- Audit logging for who uploaded which document, which File Search store was used, and when Gemini outputs were generated.

## Extensibility Roadmap
1. **Knowledge persistence**: Allow teams to build reusable knowledge bases per product area instead of per-session uploads.
2. **Workflow automation**: Push export to Jira/Xray, Azure DevOps, or TestRail when needed.
3. **Evaluation loop**: Capture user edits/acceptance to fine-tune prompts and heuristics.
4. **Team collaboration**: Shared workspaces, commenting on generated cases, version history.
5. **Advanced context reuse**: Build optional knowledge bases or cached Gemini file sets for teams that want reusable suites without juggling per-session uploads.

## Testing Strategy
- Unit tests for the upload pipeline, Gemini file-upload wrappers, and schema validators.
- Integration tests that mock Gemini responses (including file handles) to ensure deterministic UI rendering.
- E2E smoke test covering upload → Gemini file reference → generation → export.
- Reliability hooks (retry/backoff, rate limit handling) to keep UX smooth if the Gemini API throttles.

## Deployment Notes
- Start with Vercel/Netlify for the Next.js front end; host API routes there or on a lightweight Node service (Fly.io, Render, Cloud Run).
- Use managed object storage (GCS/S3) for temporary uploads before pushing them to Gemini Files; enforce TTL cleanup jobs.
- Use GitHub Actions to lint/test on every push; require `.env.local` template (`.env.example`) for any new secrets.

## Next Steps
- Scaffold the Next.js project structure summarized above.
- Implement the document upload UI + API route for temporary storage.
- Build the upload/ingestion pipeline (validation, temp storage, ingestion queue, Gemini file uploads) with pluggable preprocessors.
- Wire the generation endpoint that calls Gemini with uploaded file references and streams structured results.
- Polish UX (loading states, exports, sample prompts) and add analytics to learn how teams use the generator.

## Product Narrative (Article-Style Recap)
- Building the Gemini Test Case Generator shrinks the distance between raw requirement docs and actionable QA coverage. By leaning on Gemini 2.5 Flash plus File Search, testers iterate quickly without constantly re-authoring prompts from scratch.
- File Search's 1,048,576-token context window and automatic chunking mean we can ingest full PDFs, DOCX, and Markdown drops without manually slicing them; thinking budgets (default 1024 tokens) ensure deeper reasoning stays predictable while the pricing table ($0.15 input / $0.60 non-thinking output / $3.50 thinking output) keeps finance in the loop.
- Product flow: Upload files → Gemini indexes them via File Search → the orchestrator runs grounded generation that returns schema-conformant test cases with traceability to each source doc → the UI streams results, allows follow-up questions, and supports exports (JSON/CSV, Jira-ready text).
- Upcoming focus: finalize the Next.js scaffolding, harden the upload/ingestion path, implement the File Search-backed generation service, and add analytics/guardrails so we can observe how teams use the workflow.

## Local Development

### Prerequisites
- Node.js 20+
- npm 10+ (ships with recent Node releases)

### Install & Run
1. Copy the environment template and fill in secrets:
   ```bash
   cp .env.example .env.local
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Validate required env values any time with:
   ```bash
   npm run validate:env
   ```
4. Launch the Next.js App Router dev server:
   ```bash
   npm run dev
   ```
   This serves the client experience from `app/` and hot-reloads React/Tailwind changes.

### Tooling
- `npm run lint` enforces Next.js + ESLint flat-config rules across the repo.
- Tailwind scans `app/`, `components/`, and `lib/` (see `tailwind.config.js`) so utility classes declared in those folders are safelisted automatically.
- TypeScript uses `@/` absolute imports via `tsconfig.json` to reference anything under the project root (e.g., `@/lib/models/client`).
- `./run_regression.sh` runs lint, executes `vitest --coverage`, and fails if statement coverage dips below 80% so we can hand work back with a single command.

### Document Upload API
- `POST /api/uploads` accepts `multipart/form-data` via the `files` field (up to 5 files per request).
- Each file is validated (100MB limit + File Search-supported MIME types), hashed, and written to a unique directory within `TMP_DIR/<uploadId>/`.
- Free-tier File Search stores cap total indexed data at 1GB, so uploads beyond that threshold are rejected until older directories are removed from `TMP_DIR` (or the store is pruned).
- Metadata is persisted alongside the file (`metadata.json`) containing checksum + original name so later processing stages can locate and ingest the content. The ledger now tracks ingestion status (`pending → processing → ready/failed`), attempt counts, and timestamps for the latest success/failure so retries are observable.
- Gemini handles extraction/indexing automatically, so we upload raw files directly to File Search once they pass validation—no custom chunking or adapters to maintain.
- A server-side ingestion queue (`lib/server/ingestion-queue.ts`) persists pending jobs to `TMP_DIR/ingestion-queue.json` and streams the stored files into the configured Gemini File Search store with automatic retries + exponential backoff. The ledger captures the resulting `documentName` so later stages can reference the processed asset even after a server restart.
- The API responds with `UploadArtifact` objects (`id`, `name`, `size`, `type`, `status`) which the client stores for later generation requests. The UI can request generation immediately; the backend blocks until the ingestion ledger reports `ready`.
- Ensure `TMP_DIR` exists and is writable before running `npm run dev`; files are not auto-cleaned yet, so purge periodically during development.

### File Search Store Maintenance
- `npm run file-store:list` enumerates every File Search store in your project; pair with `npm run file-store:ensure` to recreate the default development store if it was deleted.
- `npm run file-store:ttl -- --dry-run` surfaces File Search stores that exceed the configured TTL (defaults to 7 days) or put you over the 10-store cap. Remove the `--dry-run` flag to delete the listed stores automatically. Protect a display name with `--protect=qa-testcases-store` (defaults to `GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME`).
- Document maintenance: `npm run file-docs:list -- --store=<name>` to inspect documents, and `npm run file-docs:delete -- --store=<name> --displayName="spec.pdf"` (or `--contains=` / `--document=`) to prune outdated uploads before re-ingesting.

### TMP_DIR Maintenance & TTL Cleanup
- Run `npm run tmp:cleanup` to delete upload directories older than `UPLOAD_TMP_TTL_HOURS` (defaults to 24). This script is safe to schedule via cron for long-lived dev environments.
- `metadata.json` is the source of truth for creation/ingestion timestamps. If metadata is missing, the script falls back to filesystem `mtime`.

### Test Case Generation API
- `POST /api/generate` accepts `{ prompt: { instruction: string }, uploads: UploadArtifact[] }` and streams [NDJSON](https://ndjson.org/) events back to the browser.
- Event types include `status` (friendly updates), `delta` (raw Gemini JSON streaming chunks), `card` (validated `TestCaseCard` payloads), `error`, and `done`.
- The route waits for every referenced upload to finish File Search ingestion (polling `metadata.json`) before calling Gemini with a typed `responseSchema`. Failures propagate as `error` events so the UI can surface them inline.
