import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
const stats = { total: 22, urgentCount: 2, responseRate: 50, byCategory: [{ category: "workplace", count: 9 }, { category: "management", count: 8 }, { category: "safety", count: 2 }, { category: "other", count: 2 }, { category: "suggestion", count: 1 }], bySentiment: [{ sentiment: "negative", count: 2 }, { sentiment: "neutral", count: 18 }, { sentiment: "positive", count: 2 }], byStatus: [{ status: "new", count: 11 }, { status: "acknowledged", count: 8 }, { status: "under_review", count: 3 }], recent: [{ id: 12, category: "safety", subject: "A safer workplace", status: "acknowledged", is_urgent: true, created_at: "2026-05-20T12:00:00Z" }] };
test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(process.env.TEST_USER_EMAIL || "ananya@technova.in");
  await page.locator('input[name="password"]').fill(process.env.TEST_USER_PASSWORD || "Welcome@123");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(url => !url.pathname.includes("/login"));
});
test("dashboard displays accurate shares and exports aggregate data only", async ({ page }) => {
  await page.route("**/api/v1/feedback/dashboard", route => route.fulfill({ json: { success: true, data: stats } }));
  await page.goto("/feedback/dashboard");
  await expect(page.locator(".fd-stat").first().locator("strong")).toHaveText("22");
  await page.getByRole("button", { name: "Percentage", exact: true }).click();
  await expect(page.locator(".fd-category").first().locator("strong")).toHaveText("41%");
  await expect(page.getByRole("button", { name: "Percentage", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".fd-legend")).toContainText("82%");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Report" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("feedback-summary.csv");
  const csv = await readFile((await download.path())!, "utf8");
  expect(csv).toContain('"Total Feedback","22"');
  expect(csv).toContain('"Workplace","9"');
  expect(csv).not.toContain("A safer workplace");
  await page.screenshot({ path: "e2e/screenshots/feedback-dashboard-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("heading", { name: "A safer workplace" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test("failure does not masquerade as zero data and retry recovers to an empty dashboard", async ({ page }) => {
  let failed = true;
  await page.route("**/api/v1/feedback/dashboard", route => failed ? route.fulfill({ status: 500, json: { success: false } }) : route.fulfill({ json: { success: true, data: { total: 0, urgentCount: 0, responseRate: 0, byCategory: [], bySentiment: [], byStatus: [], recent: [] } } }));
  await page.goto("/feedback/dashboard");
  await expect(page.locator(".feedback-dash").getByRole("alert")).toContainText("could not be loaded");
  await expect(page.getByRole("button", { name: "Export Report" })).toBeDisabled();
  await expect(page.locator(".fd-stat")).toHaveCount(0);
  failed = false;
  await page.locator(".feedback-dash").getByRole("button", { name: "Retry" }).click();
  await expect(page.locator(".fd-stat").first().locator("strong")).toHaveText("0");
  await expect(page.locator(".fd-recent")).toHaveText("No feedback yet.");
});

test("sparse charts stay compact and the floating assistant does not obscure recent feedback", async ({ page }) => {
  await page.route("**/api/v1/feedback/dashboard", route => route.fulfill({ json: { success: true, data: { ...stats, total: 2, byCategory: [{ category: "management", count: 1 }, { category: "harassment", count: 1 }], bySentiment: [{ sentiment: "neutral", count: 1 }, { sentiment: "negative", count: 1 }] } } }));
  await page.goto("/feedback/dashboard");
  await expect(page.locator(".fd-charts")).toHaveClass(/fd-charts-compact/);
  const panel = await page.locator(".fd-charts .fd-panel").first().boundingBox();
  expect(panel!.height).toBeLessThan(250);
  await expect(page.locator(".fd-recent")).toContainText("A safer workplace");
  await expect(page.getByText("EMP AI", { exact: true })).toHaveCount(0);
});
