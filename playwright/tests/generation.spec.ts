import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const fixturesDir = path.resolve(process.cwd(), 'playwright/fixtures/e2etest');

const fixtureFiles = [
  { name: 'api-docs.json', mime: 'application/json' },
  { name: 'README.md', mime: 'text/markdown' },
].map((file) => ({
  ...file,
  path: path.join(fixturesDir, file.name),
  size: fs.statSync(path.join(fixturesDir, file.name)).size,
}));

test.describe('Gemini Test Case Generator', () => {
  test('uploads docs and requests API /products coverage', async ({ page }) => {
    const uploadArtifacts = fixtureFiles.map((file) => ({
      id: crypto.randomUUID(),
      name: file.name,
      size: file.size,
      type: file.mime,
      status: 'ready',
    }));

    await page.route('**/api/uploads', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ uploads: uploadArtifacts }),
      });
    });

    await page.route('**/api/generate', async (route) => {
      const events = [
        { type: 'status', message: 'Waiting for uploads to ingest…' },
        { type: 'status', message: 'Calling Gemini…' },
        {
          type: 'plan',
          summary: 'Products API coverage summary grounded in uploaded docs.',
          objectives: [
            'Cover GET /products happy path for catalog read access.',
            'Exercise authorization and validation edge cases.',
          ],
        },
        {
          type: 'card',
          card: {
            id: 'card-products-1',
            title: 'GET /products returns catalog inventory',
            priority: 'P1',
            risk: 'Medium',
            steps: [
              'Call GET /products with seeded admin token',
              'Validate 200 OK and JSON array output',
              'Match payload schema documented in api-docs.json',
            ],
            expected: 'Products API responds with catalog inventory referencing api-docs.json',
            citations: uploadArtifacts.map((upload) => upload.name),
          },
        },
        { type: 'done', usage: { tokens: 256 } },
      ];
      await route.fulfill({
        status: 200,
        contentType: 'application/x-ndjson; charset=utf-8',
        body: events.map((event) => JSON.stringify(event)).join('\n'),
      });
    });

    await page.goto('/');

    const prompt = page.getByRole('textbox', { name: 'Prompt' });
    await prompt.fill('Generate API /products tests that hit auth, validation, and success paths.');

    const fileInput = page.getByLabel('Select files');
    await fileInput.setInputFiles(fixtureFiles.map((file) => file.path));

    for (const fixture of fixtureFiles) {
      await expect(page.getByText(fixture.name)).toBeVisible();
    }

    await page.getByRole('button', { name: 'Generate test cases' }).click();

    await expect(page.getByText('Products API coverage summary', { exact: false })).toBeVisible();
    await expect(page.getByText('GET /products returns catalog inventory')).toBeVisible();
    await expect(page.getByText('Gemini response complete.')).toBeVisible();
    await expect(page.getByLabel('Priority filter')).toBeVisible();
  });
});
