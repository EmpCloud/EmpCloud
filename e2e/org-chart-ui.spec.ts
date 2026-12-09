import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(process.env.TEST_USER_EMAIL || "ananya@technova.in");
  await page.locator('input[name="password"]').fill(process.env.TEST_USER_PASSWORD || "Welcome@123");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(url => !url.pathname.includes("/login"));
});

test("organization chart has readable connectors and working controls", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/org-chart");
  await expect(page.locator(".org-person-card").first()).toBeVisible();
  await expect(page.locator(".org-canvas")).toHaveCSS("min-height", "560px");
  await expect(page.locator(".org-connector").first()).toHaveCSS("background-color", "rgb(168, 180, 204)");
  const zoom = page.locator(".org-controls > div");
  const before = await zoom.innerText();
  await page.getByTitle("Zoom in", { exact: true }).click();
  await expect(zoom).not.toHaveText(before);
  await page.getByTitle("View all people", { exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await page.screenshot({ path: "e2e/screenshots/org-chart-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".org-summary")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.screenshot({ path: "e2e/screenshots/org-chart-mobile.png", fullPage: true });
});
