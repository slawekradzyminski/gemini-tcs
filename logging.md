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
    `parseCardsFromResponse` validates so regressions can be diffed later.

• Implementation Mechanics

  - `types/observability/llm.ts` defines the structured payloads. `lib/server/observability.ts` writes each
    event as pretty JSON to `llmlogs/<traceId>.log` (gitignored) and mirrors a compact line to stdout so the
    sink can be swapped (LangSmith, Helicone, OTEL) without touching call sites.
  - `lib/server/generation.ts` emits `request.started`, `chunk.received`, `response.completed`, and
    `response.failed` events while it streams data back to the browser. The helper safely serializes nested
    SDK objects before writing them.
  - To protect secrets in CI, `vitest.setup.ts` forces `LLM_OBSERVABILITY_ENABLED=false` so tests don’t
    create log files. Local runs inherit the default-on behavior unless you set the env var to `false`.

• Implementation Status

  - Observability is enabled by default via `lib/env/server.ts`, but can be suppressed by exporting
    `LLM_OBSERVABILITY_ENABLED=false`.
  - `app/api/generate/route.ts` now stamps every NDJSON frame with its `traceId`; those IDs match the files
    under `llmlogs/`.
  - `lib/server/generation.ts` pushes the structured lifecycle events described above, and
    `lib/server/observability.spec.ts` verifies both the enabled/disabled paths.
  - `.gitignore` excludes `llmlogs/` so trace artifacts never land in git.
