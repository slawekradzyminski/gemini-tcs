# Collaboration Notes

- This project is maintained collaboratively with the Codex agent assisting on implementation tasks.
- Do not run any git command unless explicitly requested by user
- **Push Access:** Only the repository owner (you) will run `git push`. The agent prepares commits locally but never pushes upstream.
- When requesting changes, please pull latest from `origin/main` before assigning new work so histories stay aligned.
- Always run the regression suite (`npm test` or `npx vitest run --coverage`) and lint (`npm run lint`) before handing work back so we catch issues early. Aim for 80% test coverage
- You can access context7 MCP (for querying tool documentation) and Playwright MCP (for browser access)

## Coding Standards

### Project Structure
- **Test files** are colocated with implementation files (e.g., `lib/doc-processing/chunk-text.spec.ts`)
- **TypeScript types** are defined in `/types` folder
- **Zod schemas** are defined in `/schemas` folder
- Tests follow the pattern: `// given`, `// when`, `// then` for setup, action, and assertions
- API tests are ordered by response code ascending (200 → 400 → 401 → 403 → 404 → etc.)

### Code Style
- Use **arrow functions** instead of `function` declarations
- Use modern ES6+ syntax (import/export, const/let)
- Do not add comments explaining the code - code should be self-documenting
- Create TypeScript types in `/types` folder
- Use `npm` as the package manager

