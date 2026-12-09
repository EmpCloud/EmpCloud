import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(process.env.TEST_USER_EMAIL || "ananya@technova.in");
  await page.locator('input[name="password"]').fill(process.env.TEST_USER_PASSWORD || "Welcome@123");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(url => !url.pathname.includes("/login"));
});

const dashboard = {
  active_count: 18, total_count: 51, draft_count: 26, closed_count: 7,
  total_responses: 11, avg_response_rate: 0, enps_score: 100, user_count: 117,
  recent_surveys: Array.from({ length: 8 }, (_, index) => ({
    id: index + 1, title: `Employee experience ${index + 1}`, type: index ? "pulse" : "onboarding",
    status: index % 3 === 0 ? "active" : index % 3 === 1 ? "draft" : "closed",
    response_count: index, created_at: "2026-11-20T12:00:00Z",
  })),
  response_trend: [3, 6, 5, 7, 11].map((responses, index) => ({ date: `2026-11-${String(3 + index * 6).padStart(2, "0")}`, responses })),
};

test("reference layout preserves values, destinations and accessible trend data", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.route("**/api/v1/surveys/dashboard", route => route.fulfill({ json: { success: true, data: dashboard } }));
  await page.goto("/surveys/dashboard");
  await expect(page.locator(".sd-stat strong")).toHaveText(["18", "11", "0%", "51"]);
  await expect(page.locator(".sd-enps")).toHaveAttribute("data-tone", "positive");
  await expect(page.locator(".sd-enps-number")).toHaveText("100");
  await expect(page.getByRole("link", { name: "Create Survey", exact: true })).toHaveAttribute("href", "/surveys/builder");
  await expect(page.locator(".sd-stat").first()).toHaveAttribute("href", "/surveys/list?status=active");
  await expect(page.getByRole("link", { name: "Employee experience 1", exact: true })).toHaveAttribute("href", "/surveys/1/results");
  await expect(page.locator(".sd-table tbody tr")).toHaveCount(8);
  await expect(page.locator(".sd-trend table tbody tr")).toHaveCount(5);
  await page.screenshot({ path: "e2e/screenshots/survey-desktop.png", fullPage: true });
});

test("mobile contains horizontal scrolling and distinguishes zero, missing and negative scores", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let score: number | null = 0;
  await page.route("**/api/v1/surveys/dashboard", route => route.fulfill({ json: { success: true, data: { ...dashboard, enps_score: score } } }));
  await page.goto("/surveys/dashboard");
  await expect(page.locator(".sd-enps-number")).toHaveText("0");
  await expect(page.locator(".sd-enps")).toHaveAttribute("data-tone", "neutral");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await expect(page.locator(".sd-table-scroll")).toHaveCSS("overflow-x", "auto");
  await page.screenshot({ path: "e2e/screenshots/survey-mobile.png", fullPage: true });
  score = -35;
  await page.reload();
  await expect(page.locator(".sd-enps")).toHaveAttribute("data-tone", "negative");
  score = null;
  await page.reload();
  await expect(page.locator(".sd-enps")).toHaveAttribute("data-tone", "empty");
  await expect(page.locator(".sd-enps-number")).toHaveText("—");
});

test("failed dashboard can retry safely into an empty state", async ({ page }) => {
  let failing = true;
  await page.route("**/api/v1/surveys/dashboard", route => route.fulfill(failing
    ? { status: 500, json: { success: false } }
    : { json: { success: true, data: { ...dashboard, recent_surveys: [], response_trend: [] } } }));
  await page.goto("/surveys/dashboard");
  await expect(page.locator('.survey-dash [role="alert"]')).toBeVisible();
  failing = false;
  await page.locator('.survey-dash button').click();
  await expect(page.locator(".sd-stats")).toBeVisible();
  await expect(page.locator(".sd-trend-empty")).toBeVisible();
  await expect(page.locator(".sd-table tbody td")).toHaveCount(1);
});
