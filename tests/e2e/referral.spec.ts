import { test, expect } from "@playwright/test";

/**
 * E2E parrainage (#280/#282) : les pages de données personnelles ne sont
 * jamais accessibles sans session.
 */
test.describe("Parrainage — accès anonyme", () => {
  test("dashboard parrainage → /login", async ({ page }) => {
    await page.goto("/dashboard/referral");
    await page.waitForLoadState("domcontentloaded");
    expect(new URL(page.url()).pathname).toMatch(/\/login$/);
  });

  test("dashboard récompenses → /login", async ({ page }) => {
    await page.goto("/dashboard/rewards");
    await page.waitForLoadState("domcontentloaded");
    expect(new URL(page.url()).pathname).toMatch(/\/login$/);
  });
});
