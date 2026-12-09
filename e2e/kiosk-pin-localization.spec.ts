import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(process.env.TEST_USER_EMAIL || "ananya@technova.in");
  await page.locator('input[name="password"]').fill(process.env.TEST_USER_PASSWORD || "Welcome@123");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(url => !url.pathname.includes("/login"));
});




test("German kiosk security, liveness and organization helper text is localized", async ({ page }) => {
  await page.route("**/api/v3/biometric/**", route => {
    expect(route.request().method()).toBe("GET");
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({ json: { code: 200, data: path.endsWith("/status") ? { status: "true" } : path.endsWith("/liveness-settings") ? { enabled: true, level: "moderate" } : [] } });
  });
  await page.goto("/biometrics/kiosk-pin");
  await page.getByRole("button", { name: "Change language", exact: true }).click();
  await page.getByRole("menuitemradio", { name: /Deutsch/ }).click();
  await expect(page.getByRole("button", { name: "Funktionsweise ansehen" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sicherheitsrichtlinien für die PIN" })).toBeVisible();
  await expect(page.getByText("Geben Sie Ihre PIN an niemanden weiter", { exact: true })).toBeVisible();
  await expect(page.getByText("Aktualisieren Sie Ihre PIN regelmäßig", { exact: true })).toBeVisible();
  await expect(page.getByText("Der Zugriffsverlauf ist hier nicht verfügbar.", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Funktionsumfang" })).toBeVisible();
  await expect(page.getByText("Hilft, Täuschungen durch Fotos oder Videos zu verhindern", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Organisation hinzufügen", { exact: true })).toBeVisible();
  await expect(page.getByText("Fügen Sie eine Organisation hinzu, damit deren Mitarbeiter sich an Ihren Kiosk-Geräten anmelden können.", { exact: true })).toBeVisible();
});
