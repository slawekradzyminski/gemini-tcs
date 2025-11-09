import { expect, test } from '@playwright/test';
import { fixtureFiles } from '@/playwright/utils/fixtures';
import { stubGenerateRoute, stubUploadRoute } from '@/playwright/mocks/routes';

test.describe('Gemini Test Case Generator', () => {
  test('uploads docs and requests API /products coverage', async ({ page }) => {
    const uploadArtifacts = await stubUploadRoute(page);
    await stubGenerateRoute(page, uploadArtifacts);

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

  test('allows removing uploaded documents before generation', async ({ page }) => {
    const uploadArtifacts = await stubUploadRoute(page);

    await page.goto('/');

    const fileInput = page.getByLabel('Select files');
    await fileInput.setInputFiles(fixtureFiles.map((file) => file.path));

    const firstUpload = uploadArtifacts[0];
    await page.getByRole('button', { name: `Remove ${firstUpload.name}` }).click();
    await expect(page.getByText(firstUpload.name)).not.toBeVisible();

    const secondUpload = uploadArtifacts[1];
    await page.getByRole('button', { name: `Remove ${secondUpload.name}` }).click();
    await expect(page.getByText('No files queued yet.')).toBeVisible();
  });
});
