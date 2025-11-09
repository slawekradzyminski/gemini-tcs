# Gemini API Key Rotation Runbook

Rotate keys proactively every 90 days (or immediately if compromised).

## 1. Create the new key
1. Visit [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Create a new key under the shared project and label it with the environment (e.g., `gemini-tc-dev-2025-02`).

## 2. Update local development
1. Copy the new value.
2. Update your `.env.local` (or shell export) with:
   ```bash
   GEMINI_API_KEY="new-key"
   ```
3. Restart `npm run dev` so the server picks up the new key.

## 3. Update shared secrets
Depending on deployment target:
- **CI (GitHub Actions / Jenkins)**: update the `GEMINI_API_KEY` secret in the build system UI.
- **Hosted environments**: update the platform-specific secret (e.g., Vercel env var, Kubernetes secret) and redeploy.

## 4. Revoke the old key
Once every environment confirms success:
1. Return to AI Studio.
2. Delete the old key.
3. Note the rotation in `llmlogs/` or your team’s runbook tracker.

## 5. Validate
Run the regression script to ensure uploads + generation succeed with the new key:
```bash
./run_regression.sh
```
Keep an eye on `llmlogs/` (or centralized observability once wired) for any `401`/`403` responses that might indicate a missed environment.
