import { expect, test } from '@playwright/test';

test.describe('Navigation links', () => {
  test('home header link opens documentation', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'View documentation' }).click();
    await expect(page).toHaveURL(/\/docs$/);
    await expect(page.getByRole('heading', { name: 'Documentation Library' })).toBeVisible();
  });

  test('docs header link returns to home', async ({ page }) => {
    await page.goto('/docs');
    await page.getByRole('link', { name: 'Gemini Test Case Generator Grounded Test Planning' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('textbox', { name: 'Prompt' })).toBeVisible();
  });
});
