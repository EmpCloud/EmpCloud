import { test, expect, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(process.env.TEST_USER_EMAIL || "ananya@technova.in");
  await page.locator('input[name="password"]').fill(process.env.TEST_USER_PASSWORD || "Welcome@123");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(url => !url.pathname.includes("/login"));
});

const programs = [
  { id: 1, title: "Team Fitness", description: "Move together", program_type: "fitness", start_date: "2026-12-01", end_date: "2026-12-30", enrolled_count: 2, max_participants: 10, points_reward: 50 },
  { id: 2, title: "Completed Yoga", description: "Daily stretches", program_type: "yoga", enrolled_count: 1, max_participants: null, points_reward: 0 },
  { id: 3, title: "Full Meditation", program_type: "meditation", enrolled_count: 3, max_participants: 3, points_reward: 0 },
  { id: 4, title: "Available Yoga", description: "A calm morning", program_type: "yoga", start_date: "2026-12-01", enrolled_count: 0, max_participants: 8, points_reward: 7 },
];
async function fixtures(page: Page) {
  const state = { enrolled: [{ program_id: "1", enrollment_status: "enrolled" }, { program_id: 2, enrollment_status: "completed" }], requests: [] as URL[], failList: false };
  await page.route("**/api/v1/wellness/summary", route => route.fulfill({ json: { success: true, data: { checkin_streak: 0, completed_goals_count: 4, latest_mood: "good", enrolled_programs: state.enrolled } } }));
  await page.route("**/api/v1/wellness/programs?**", route => {
    const url = new URL(route.request().url());
    state.requests.push(url);
    if (state.failList) return route.fulfill({ status: 500, json: { success: false } });
    const data = url.searchParams.get("page") === "2" ? [{ ...programs[3], id: 5, title: "Next page program" }] : url.searchParams.get("program_type") ? programs.filter(p => p.program_type === url.searchParams.get("program_type")) : programs;
    return route.fulfill({ json: { success: true, data, meta: { total: 25, total_pages: 3 } } });
  });
  return state;
}

test("membership, completion and capacity states are correct; enrolling refreshes cards", async ({ page }) => {
  const state = await fixtures(page);
  let enrolledId = "";
  await page.route("**/api/v1/wellness/programs/4/enroll", async route => {
    expect(route.request().method()).toBe("POST");
    enrolledId = "4";
    state.enrolled.push({ program_id: "4", enrollment_status: "enrolled" });
    await route.fulfill({ json: { success: true, data: { enrollment_id: 100 } } });
  });
  await page.goto("/wellness");
  await expect(page.getByRole("heading", { name: "Wellness Programs", exact: true })).toBeVisible();
  await expect(page.locator(".wellprog-stat").nth(1).locator("strong")).toHaveText("1");
  await expect(page.getByRole("article", { name: "Team Fitness" }).getByRole("button", { name: "Enrolled", exact: true })).toBeDisabled();
  await expect(page.getByRole("article", { name: "Completed Yoga" }).getByRole("button", { name: "Completed", exact: true })).toBeDisabled();
  await expect(page.getByRole("article", { name: "Full Meditation" }).getByRole("button", { name: "Program Full", exact: true })).toBeDisabled();
  const available = page.getByRole("article", { name: "Available Yoga" });
  await available.getByRole("button", { name: "Enroll Now", exact: true }).click();
  await expect(available.getByRole("button", { name: "Enrolled", exact: true })).toBeDisabled();
  expect(enrolledId).toBe("4");
  await expect(page.getByRole("status")).toHaveText("Successfully enrolled in program");
});

test("list view and type filter survive pagination, reload and filter changes", async ({ page }) => {
  const state = await fixtures(page);
  await page.goto("/wellness");
  await page.getByRole("button", { name: "List view", exact: true }).click();
  await expect(page.locator(".wellprog-cards")).toHaveClass(/is-list/);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Next page program" })).toBeVisible();
  await page.getByRole("combobox", { name: "Filter programs by type" }).selectOption("yoga");
  await expect(page).toHaveURL(/type=yoga/);
  expect(new URL(page.url()).searchParams.has("page")).toBe(false);
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Filter programs by type" })).toHaveValue("yoga");
  await expect(page.getByRole("button", { name: "List view" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("article")).toHaveCount(2);
  expect(state.requests.at(-1)?.searchParams.get("program_type")).toBe("yoga");
  expect(state.requests.at(-1)?.searchParams.get("is_active")).toBe("true");
});

test("load errors keep filters and provide a working retry", async ({ page }) => {
  const state = await fixtures(page);
  state.failList = true;
  await page.goto("/wellness?type=yoga&view=list");
  await expect(page.getByRole("alert")).toContainText("Programs could not be loaded");
  await expect(page.getByRole("combobox", { name: "Filter programs by type" })).toHaveValue("yoga");
  state.failList = false;
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByRole("article", { name: "Available Yoga" })).toBeVisible();
  await expect(page.getByRole("button", { name: "List view" })).toHaveAttribute("aria-pressed", "true");
});

test("mobile controls reflow and failed enrollment remains retryable", async ({ page }) => {
  await fixtures(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/v1/wellness/programs/4/enroll", route => route.fulfill({ status: 409, json: { success: false } }));
  await page.goto("/wellness");
  const card = page.getByRole("article", { name: "Available Yoga" });
  await card.getByRole("button", { name: "Enroll Now", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Failed to enroll in program");
  await expect(card.getByRole("button", { name: "Enroll Now", exact: true })).toBeEnabled();
  const bounds = await page.locator(".wellness-programs-page").boundingBox();
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "List view", exact: true }).click();
  await expect(page.locator(".wellprog-cards")).toHaveClass(/is-list/);
});
