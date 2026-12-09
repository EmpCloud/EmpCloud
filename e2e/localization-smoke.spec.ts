import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const catalog = (language: string) => JSON.parse(readFileSync(`packages/client/src/locales/${language}.json`, "utf8"));
test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(process.env.TEST_USER_EMAIL || "ananya@technova.in");
  await page.locator('input[name="password"]').fill(process.env.TEST_USER_PASSWORD || "Welcome@123");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(url => !url.pathname.includes("/login"));
});



for (const language of ["en", "de", "fr", "es", "pt", "hi", "ar", "ja", "zh"]) {
  test(`${language}: submission and feedback management labels update without changing user content`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    const text = catalog(language);
    await page.route("**/api/v1/feedback/dashboard", route => route.fulfill({ json: { success: true, data: { byStatus: [{ status: "new", count: 2 }] } } }));
    await page.route(/\/api\/v1\/feedback(?:\?|$)/, route => route.fulfill({ json: { success: true, data: [{ id: 1, subject: "Employee-authored title", message: "Employee content must stay unchanged.", category: "safety", status: "new", sentiment: "negative", is_urgent: true, created_at: "2026-07-13T08:30:00Z" }], meta: { page: 1, total_pages: 1 } } }));
    await page.goto("/feedback/submit");
    if (language !== "en") {
      await page.getByRole("button", { name: "Change language", exact: true }).click();
      await page.locator(`[role="menuitemradio"][lang="${language}"]`).click();
    }
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    await expect(page.locator("html")).toHaveAttribute("dir", language === "ar" ? "rtl" : "ltr");
    await expect(page.getByRole("heading", { name: text.submitFeedback.page.title, exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: text.submitFeedback.action.submit, exact: true })).toBeVisible();
    await page.goto("/feedback");
    await expect(page.getByRole("heading", { name: text.feedback.list.title, exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: text.nav.assetCategories, exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Employee-authored title", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: text.feedback.list.respond, exact: true })).toBeVisible();
    await expect(page.getByRole("combobox", { name: text.feedback.list.allCategories, exact: true })).toBeVisible();
    if (language === "ar" || language === "de") {
      await page.screenshot({ path: `e2e/screenshots/localization-${language}-desktop.png`, fullPage: true });
      await page.setViewportSize({ width: 390, height: 844 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: `e2e/screenshots/localization-${language}-mobile.png`, fullPage: true });
    }
    expect(errors).toEqual([]);
  });
}

test("German calendar popover uses German month and weekday names", async ({ page }) => {
  const text = catalog("de");
  await page.goto("/attendance/regularizations");
  await page.getByRole("button", { name: "Change language", exact: true }).click();
  await page.locator('[role="menuitemradio"][lang="de"]').click();
  await page.getByLabel(text.attendance.regularizations.dateRange, { exact: true }).click();
  const calendar = page.locator(".rdp-wrap");
  await expect(calendar).toBeVisible();
  await expect(calendar.getByRole("gridcell", { name: /^Montag,/ }).first()).toBeVisible();
  await expect(calendar.getByRole("gridcell", { name: /^Monday,/ })).toHaveCount(0);
});

test("German legacy management screens translate their labels and month names", async ({ page }) => {
  const text = catalog("de");
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/leave/settings");
  await page.getByRole("button", { name: "Change language", exact: true }).click();
  await page.locator('[role="menuitemradio"][lang="de"]').click();
  await expect(page.getByRole("heading", { name: text.interfaceText.leaveConfiguration, exact: true })).toBeVisible();
  await expect(page.getByRole("option", { name: "Januar", exact: true })).toHaveCount(1);
  await page.getByRole("button", { name: text.interfaceText.leaveTypes, exact: true }).click();
  await expect(page.getByRole("button", { name: text.interfaceText.addType, exact: true })).toBeVisible();
  await page.getByRole("button", { name: text.interfaceText.addType, exact: true }).click();
  await expect(page.locator("label").filter({ hasText: text.interfaceText.annualQuotaDays })).toBeVisible();
  await page.goto("/assets/categories");
  await expect(page.getByText(text.assetCategories.stats.totalCategories, { exact: true })).toBeVisible();
  await expect(page.getByRole("searchbox", { name: text.assetCategories.filters.searchLabel, exact: true })).toBeVisible();
  await page.goto("/employees");
  await expect(page.getByRole("heading", { name: text.employees.directory.title, exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
