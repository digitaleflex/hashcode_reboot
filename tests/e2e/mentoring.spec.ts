import { test, expect } from "@playwright/test";

/**
 * E2E mentorat / 2FA (#287, #286).
 *
 * Ces scénarios ne nécessitent aucune session :
 *  - les pages membres anonymes redirigent vers /login ;
 *  - /verify-2fa est publique et doit rendre son formulaire ;
 *  - /admin/setup-2fa exige une session membre (proxy).
 */
test.describe("Mentorat & 2FA — accès anonyme", () => {
  test("setup mentorat anonyme → /login", async ({ page }) => {
    await page.goto("/dashboard/mentoring/setup");
    await page.waitForLoadState("domcontentloaded");
    expect(new URL(page.url()).pathname).toMatch(/\/login$/);
  });

  test("dashboard mentorat anonyme → /login", async ({ page }) => {
    await page.goto("/dashboard/mentoring");
    await page.waitForLoadState("domcontentloaded");
    expect(new URL(page.url()).pathname).toMatch(/\/login$/);
  });

  test("/verify-2fa rend le formulaire", async ({ page }) => {
    await page.goto("/verify-2fa?next=%2Fdashboard");
    await expect(
      page.getByRole("heading", { name: "Vérification en deux étapes" }),
    ).toBeVisible();
    await expect(page.locator("#twofa-code")).toBeVisible();
  });

  test("/admin/setup-2fa anonyme → /login", async ({ page }) => {
    await page.goto("/admin/setup-2fa");
    await page.waitForLoadState("domcontentloaded");
    expect(new URL(page.url()).pathname).toMatch(/\/login$/);
  });
});
