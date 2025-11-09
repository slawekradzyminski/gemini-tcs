# Demo Script – Gemini Test Case Generator

Use this outline to deliver a consistent walkthrough of the experience.

## 1. Setup (30 seconds)
1. Start the dev server: `npm run dev`.
2. Open [http://localhost:3000](http://localhost:3000) (or the deployed URL).
3. Mention that uploads are grounded through Gemini File Search and streamed into the client.

## 2. Upload requirements (1 minute)
1. Drag `playwright/fixtures/e2etest/README.md` and `api-docs.json` into the upload surface.
2. Point out:
   - Validation (size/MIME guardrails).
   - Status pills that show when artifacts are ready for ingestion.
   - Ability to remove an upload if it was added by mistake.

## 3. Prompt + model selection (1 minute)
1. Highlight the seeded instruction and explain that it’s customizable.
2. Switch the model dropdown to demonstrate the other available Gemini variants.
3. Paste or type a focused instruction, e.g., “Generate API /products regression coverage plus edge cases for authorization.”

## 4. Generation stream (2 minutes)
1. Click **Generate test cases**.
2. Narrate the status messages (“Waiting for uploads to ingest…”, “Calling Gemini…”).
3. Scroll through the streaming preview, then point out how it collapses once cards arrive.
4. Highlight:
   - Feature summary + objectives.
   - Priority/risk filters.
   - Citation chips that tie back to the uploaded files.

## 5. Output + export (1 minute)
1. Use the filters to show how quickly you can zero in on P0/P1 cases.
2. Demonstrate both CSV and JSON export buttons.
3. Click “Copy for Jira” and paste into a text editor to show the formatted payload.

## 6. Follow-up prompts (optional, 30 seconds)
- If time allows, tweak the instruction (e.g., “Add negative tests for invalid IDs”) and re-run to show iterative planning.

## 7. Close (30 seconds)
- Summarize key differentiators: grounded uploads, schema-validated streaming, export-ready outputs.
- Mention automated coverage (unit + Playwright) and the regression script for confidence.
