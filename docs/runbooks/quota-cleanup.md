# Quota Cleanup Runbook

Use this guide when Gemini reports storage/ingestion quota pressure or when the local temp directory grows too large.

## 1. Remove processed uploads from temp storage
Uploads live under `TMP_DIR` (defaults to `<repo>/.tmp`). Remove stale folders safely:
```bash
TMP_DIR=/absolute/path/to/tmp node scripts/tmp-cleanup.js
```
The script deletes upload directories whose ingestion status is `ready` or `failed` and whose `updatedAt` exceeds the retention window baked into `scripts/tmp-cleanup.js`.

## 2. Prune File Search documents beyond quota
Follow the [Store Maintenance Runbook](./store-maintenance.md) to list documents and delete the oldest ones. Prioritize:
- Documents older than the product requirement’s lifecycle.
- Large PDFs/ZIPs that are no longer referenced by recent prompts.

## 3. Delete entire dev stores if necessary
When a store is dedicated to a temporary environment you can delete and recreate it:
```bash
npm run file-store:delete
```
You will be prompted for the store’s internal name. Recreate it right away via `npm run file-store:ensure` before kicking off new uploads.

## 4. Reset ingestion queue state (last resort)
If disk usage is still high because of stuck jobs, delete the queue backing file:
```bash
rm -f $TMP_DIR/ingestion-queue.json
```
Then re-run `npm run dev` (or the background worker) to rebuild the queue. Only perform this after verifying there are no in-flight uploads you still care about.
