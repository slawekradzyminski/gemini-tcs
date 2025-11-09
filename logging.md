• Gemini Logging Approach

  - Intercept every model call inside `lib/server/generation.ts:15` where `ai.models.generateContentStream`
    is invoked. Wrap the call with `recordLLMEvent` so the full request payload (prompt text, tool config,
    file-search store, document summary) is captured before Gemini is invoked and the streaming metadata is
    captured afterward.
  - Emit a `traceId` from `app/api/generate/route.ts:25` when the NDJSON stream is created so UI events
    (`status`, `delta`, `card`, `done`) can be correlated with backend traces. The ID is forwarded into
    `streamTestCaseGeneration` and stamped on every log entry.

• Data to Capture

  - Request: system + user prompt, document list from `summarizeUploadsForPrompt`, the file-search store
    name/topK, temperature, thinkingBudget, and any user/session identifiers already attached to the API
    call.
  - Response: every chunk’s `chunk.candidates`, tool calls, token usage, and the final JSON that
    `parseModelResponse` validates so regressions can be diffed later.

• Implementation Mechanics

  - `types/observability/llm.ts` and `types/observability/store.ts` define the structured payloads.
    `lib/server/observability.ts` writes every event (LLM + store) into the same
    `llmlogs/<traceId>.log` file so an entire session stays grouped, while also mirroring a compact line to
    stdout for downstream sinks (LangSmith, Helicone, OTEL, etc.).
  - `lib/server/generation.ts` emits `request.started`, `chunk.received`, `response.completed`, and
    `response.failed` events while it streams data back to the browser. The helper safely serializes nested
    SDK objects before writing them.
  - To protect secrets in CI, `vitest.setup.ts` forces `LLM_OBSERVABILITY_ENABLED=false` so tests don’t
    create log files. Local runs inherit the default-on behavior unless you set the env var to `false`.
  - File Search handling emits `store.upload.*` and `store.document.*` events (when a traceId is supplied)
    and every generation call records a `store.documents.selected` event describing the grounded documents
    (uploadId, original name, File Search document name) associated with that session.

• Implementation Status

  - Observability is enabled by default via `lib/env/server.ts`, but can be suppressed by exporting
    `LLM_OBSERVABILITY_ENABLED=false`.
  - `app/api/generate/route.ts` stamps every NDJSON frame with its `traceId`; those IDs match the files
    under `llmlogs/`.
  - `lib/server/generation.ts` pushes the structured lifecycle events described above, and
    `lib/server/observability.spec.ts` verifies both the enabled/disabled paths (including shared LLM + store logs).
  - `.gitignore` excludes `llmlogs/` so trace artifacts never land in git.
