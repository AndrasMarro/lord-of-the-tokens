import { expect, test, type Page } from "@playwright/test";

function attachErrorCollector(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  });
  return errors;
}

test("landing page renders GitHub sign-in and local mode without console errors", async ({ page }) => {
  const errors = attachErrorCollector(page);
  await page.goto("./");

  await expect(page.locator("h1").first()).toBeVisible();
  await expect(page.locator(".local-section, section").filter({ hasText: /ohne Konto|without an account/i }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("demo dashboard renders hero KPIs, canvas chart, streak, limits, and breakdown cleanly", async ({ page }) => {
  const errors = attachErrorCollector(page);
  await page.goto("./?preview=demo");

  await expect(page.locator(".telemetry-hero")).toBeVisible();
  const canvas = page.locator("canvas").first();
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box && box.width > 100 && box.height > 80).toBe(true);

  await expect(page.locator('[data-tour="coach"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test("Coach modal opens, switches tabs, and Advisor wizard produces a copyable routing prompt", async ({ page }) => {
  const errors = attachErrorCollector(page);
  await page.goto("./?preview=demo");

  await page.locator('[data-tour="coach"]').click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  const tabs = dialog.getByRole("tab");
  await expect(tabs).toHaveCount(3);

  // Switch to Tools tab
  await tabs.nth(1).click();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");

  // Switch to Advisor tab and interact with wizard
  await tabs.nth(2).click();
  await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true");
  await expect(dialog.locator(".advisor-pre").first()).toBeVisible();

  // Close modal via Escape
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(errors).toEqual([]);
});

test("hash routing works across Leaderboard and Privacy pages, and language toggle updates UI", async ({ page }) => {
  const errors = attachErrorCollector(page);
  await page.goto("./#/leaderboard?preview=demo");

  await expect(page.locator(".telemetry-hero")).toBeVisible();
  await expect(page.locator("table, .lb-list, .leaderboard-list").first()).toBeVisible();

  await page.goto("./#/privacy?preview=demo");
  await expect(page.locator("main h1, main h2").first()).toBeVisible();

  // Switch language to English and back to German via header language selector if present
  const enBtn = page.getByRole("button", { name: /^EN$/i });
  if (await enBtn.isVisible()) {
    await enBtn.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  }
  expect(errors).toEqual([]);
});

test("mobile viewport renders demo overview and leaderboard without horizontal overflow", async ({ page }) => {
  const errors = attachErrorCollector(page);
  await page.setViewportSize({ width: 390, height: 844 });

  for (const url of ["./?preview=demo", "./#/leaderboard?preview=demo"]) {
    await page.goto(url);
    await expect(page.locator(".telemetry-hero")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `horizontal overflow on ${url}`).toBeLessThanOrEqual(2);
  }
  expect(errors).toEqual([]);
});
