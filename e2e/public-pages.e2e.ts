import { expect, test } from '@playwright/test';

// Pages that open without a session, so the review needs neither the API nor an account
const pages = [
  { name: 'login', path: '/auth/login' },
  { name: 'register', path: '/auth/register' },
  { name: 'forgot-password', path: '/auth/forgot-password' },
  { name: 'terms', path: '/legal/terminos' },
  { name: 'privacy', path: '/legal/privacidad' },
];

for (const { name, path } of pages) {
  test(`${name} fits the screen`, async ({ page }, testInfo) => {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.locator('h1, h2, h3, h4').first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    await testInfo.attach(name, {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    });

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth
    );
    expect(overflow, 'horizontal scroll in pixels').toBeLessThanOrEqual(1);
  });
}
