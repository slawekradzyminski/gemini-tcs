# Collaboration Notes

- This project is maintained collaboratively with the Codex agent assisting on implementation tasks.
- Do not run any git command unless explicitly requested by user
- **Push Access:** Only the repository owner (you) will run `git push`. The agent prepares commits locally but never pushes upstream.
- When requesting changes, please pull latest from `origin/main` before assigning new work so histories stay aligned.
- Always run the regression suite (`npm test` or `npx vitest run --coverage`) and lint (`npm run lint`) before handing work back so we catch issues early. Aim for 80% test coverage
- You can access context7 MCP (for querying tool documentation) and Playwright MCP (for browser access)

