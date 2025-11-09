# File Search Store Maintenance Runbook

Keep the shared Gemini File Search store healthy so uploads always have a place to land and old documents do not consume quota.

## Prerequisites
- `GEMINI_API_KEY` and `GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME` exported in your shell or `.env.local`.
- `npm install` has been run (required for the helper scripts under `scripts/`).

## Ensure the shared store exists
```bash
npm run file-store:ensure
```
This is idempotent—if the store already exists the command prints its name.

## Inspect existing stores
```bash
npm run file-store:list
```
Copy the `name` field (`fileSearchStores/...`) when you need to run document-level commands or delete an obsolete store.

## Cleanup stale documents
1. List documents inside the default store:
   ```bash
   GEMINI_FILE_SEARCH_STORE_NAME="fileSearchStores/abc123" npm run file-docs:list
   ```
2. Delete unwanted documents by name:
   ```bash
   GEMINI_FILE_SEARCH_DOCUMENT_NAME="fileSearchStores/abc123/documents/def456" npm run file-docs:delete
   ```

## TTL housekeeping
Run the TTL script weekly (or wire it into CI) to purge documents older than the configured threshold:
```bash
npm run file-store:ttl
```
The script respects `GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME` and only deletes documents whose `updatedAt` exceeds the TTL defined in `scripts/file-search-ttl.ts`.
