import { test, expect } from "@playwright/test";

// Real sign-in; dashboard fixtures exercise populated/empty layouts without
// creating or deleting organization records.
test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(process.env.TEST_USER_EMAIL || "ananya@technova.in");
  await page.locator('input[name="password"]').fill(process.env.TEST_USER_PASSWORD || "Welcome@123");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(url => !url.pathname.includes("/login"));
});

const dashboard = {
  wellness_score: null, active_programs: 14, total_programs: 14,
  active_participants: 0, checkin_count_30d: 0, goal_completion_rate: 38,
  completed_goals: 5, total_goals: 13, mood_distribution: {},
  avg_energy_level: null, avg_exercise_minutes: null,
  total_enrollments: 24, completed_enrollments: 9,
  top_programs: [{ id: "reference-program", title: "Team Fitness", program_type: "fitness", enrolled_count: 2, max_participants: 100, points_reward: 200, is_active: true }],
};

test("live dashboard values and empty program state match the API", async ({ page }) => {
  const response = page.waitForResponse(response => response.url().endsWith("/api/v1/wellness/dashboard") && response.request().method() === "GET");
  await page.goto("/wellness/dashboard");
  const result = await response;
  expect(result.ok()).toBeTruthy();
  const { data } = await result.json();
  await expect(page.locator(".wellness-kpi").nth(1).locator(".wellness-kpi-value")).toHaveText(String(data.active_programs));
  await expect(page.locator(".wellness-kpi").nth(2).locator(".wellness-kpi-value")).toHaveText(String(data.active_participants));
  await expect(page.locator(".wellness-table tbody tr")).toHaveCount(data.top_programs.length);
  if (!data.top_programs.length) await expect(page.locator(".wellness-no-programs")).toBeVisible();
});

test("reference dashboard retains real values, program links and keyboard modal behavior", async ({ page }) => {
  await page.route("**/api/v1/wellness/dashboard", route => route.fulfill({ json: { success: true, data: dashboard } }));
  await page.goto("/wellness/dashboard");
  await expect(page.getByRole("heading", { name: "Wellness Dashboard", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No check-in data yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Team Fitness" })).toHaveAttribute("href", "/wellness");
  await expect(page.getByRole("cell", { name: "+200", exact: true })).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "38");
  const create = page.getByRole("button", { name: "Create Program", exact: true });
  await create.click();
  const modal = page.getByRole("dialog", { name: "Create Wellness Program" });
  await expect(modal).toBeVisible();
  await expect(modal.getByLabel("Title *", { exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(modal).not.toBeVisible();
  await expect(create).toBeFocused();
});

test("mobile reflows cards and keeps a wide table inside its scroll region", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/v1/wellness/dashboard", route => route.fulfill({ json: { success: true, data: { ...dashboard, wellness_score: 75, avg_energy_level: 4, avg_exercise_minutes: 20, mood_distribution: { great: 3, good: 1 } } } }));
  await page.goto("/wellness/dashboard");
  await expect(page.getByRole("heading", { name: "Wellness Dashboard", exact: true })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Great", exact: true })).toHaveAttribute("aria-valuenow", "75");
  const dashboardBounds = await page.locator(".wellness-dashboard").boundingBox();
  expect(dashboardBounds!.x + dashboardBounds!.width).toBeLessThanOrEqual(390);
  await expect(page.getByRole("region", { name: "Top Programs by Enrollment" }).last()).toBeVisible();
  await expect(page.locator(".wellness-table-scroll")).toHaveCSS("overflow-x", "auto");
});
