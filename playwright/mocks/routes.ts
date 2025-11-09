import crypto from 'node:crypto';
import type { Page } from '@playwright/test';
import { fixtureFiles } from '@/playwright/utils/fixtures';

export type UploadArtifact = {
  id: string;
  name: string;
  size: number;
  type: string;
  status: 'ready';
};

export const buildUploadArtifacts = (): UploadArtifact[] =>
  fixtureFiles.map((file) => ({
    id: crypto.randomUUID(),
    name: file.name,
    size: file.size,
    type: file.mime,
    status: 'ready',
  }));

export const stubUploadRoute = async (page: Page, uploads: UploadArtifact[] = buildUploadArtifacts()) => {
  await page.route('**/api/uploads', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ uploads }),
    });
  });
  return uploads;
};

export const stubGenerateRoute = async (page: Page, uploads: UploadArtifact[]) => {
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
          citations: uploads.map((upload) => upload.name),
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
};
