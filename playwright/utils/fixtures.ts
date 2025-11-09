import fs from 'node:fs';
import path from 'node:path';

export const fixturesDir = path.resolve(process.cwd(), 'playwright/fixtures/e2etest');

export type FixtureFile = {
  name: string;
  mime: string;
  path: string;
  size: number;
};

export const fixtureFiles: FixtureFile[] = [
  { name: 'api-docs.json', mime: 'application/json' },
  { name: 'README.md', mime: 'text/markdown' },
].map((file) => {
  const resolvedPath = path.join(fixturesDir, file.name);
  return {
    ...file,
    path: resolvedPath,
    size: fs.statSync(resolvedPath).size,
  };
});
