import { test, expect, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(process.env.TEST_USER_EMAIL || "ananya@technova.in");
  await page.locator('input[name="password"]').fill(process.env.TEST_USER_PASSWORD || "Welcome@123");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(url => !url.pathname.includes("/login"));
});

const goal = { id: 99, title: "Walk 1000 steps", goal_type: "steps", frequency: "daily", current_value: 200, target_value: 1000, unit: "steps", status: "active" };
const programs = [
  { enrollment_id: 1, program_id: 50, title: "Team Fitness", program_type: "fitness", enrollment_status: "enrolled", progress_percentage: 25, points_reward: 50 },
  { enrollment_id: 2, program_id: 51, title: "Mindful Week", program_type: "meditation", enrollment_status: "completed", progress_percentage: 100, points_reward: 0 },
];
async function fixtures(page: Page) {
  const state = { goals: [structuredClone(goal), { ...goal, id: 100, title: "Sleep goal", goal_type: "sleep", current_value: 12, target_value: 8, unit: "hours", status: "completed" }], programs: structuredClone(programs) };
  await page.route("**/api/v1/wellness/summary", route => route.fulfill({ json: { success: true, data: { checkin_streak: 0, total_checkins: 5, avg_energy_level: null, completed_goals_count: 1, enrolled_programs: state.programs, mood_trend: [] } } }));
  await page.route("**/api/v1/wellness/goals", route => route.fulfill({ json: { success: true, data: state.goals } }));
  await page.route("**/api/v1/wellness/check-ins**", route => route.fulfill({ json: { success: true, data: [{ id: 7, check_in_date: "2026-12-02", mood: "good", energy_level: 3, sleep_hours: 0, exercise_minutes: 30 }] } }));
  return state;
}

test("goals, completed tabs, accessible history and progress values match the reference", async ({ page }) => {
  await fixtures(page);
  await page.goto("/wellness/my");
  await expect(page.getByRole("heading", { name: "My Wellness", exact: true })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Daily Check-in" })).toHaveAttribute("href", "/wellness/check-in");
  await expect(page.getByRole("progressbar", { name: "Sleep goal" })).toHaveAttribute("aria-valuenow", "100");
  await expect(page.getByText("12 / 8 hours", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Good", exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Energy: 3 out of 5" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "0.0 hours", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Completed (1)", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Mindful Week" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Team Fitness" })).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Mark Complete" })).toHaveCount(0);
});

test("goal progress and program completion retain their API payloads and refresh cards", async ({ page }) => {
  const state = await fixtures(page);
  let progressPayload: any;
  await page.route("**/api/v1/wellness/goals/99", async route => {
    progressPayload = route.request().postDataJSON();
    state.goals[0].current_value = progressPayload.current_value;
    await route.fulfill({ json: { success: true, data: state.goals[0] } });
  });
  await page.route("**/api/v1/wellness/programs/50/complete", async route => {
    state.programs[0].enrollment_status = "completed";
    state.programs[0].progress_percentage = 100;
    await route.fulfill({ json: { success: true, data: {} } });
  });
  await page.goto("/wellness/my");
  await page.getByRole("button", { name: "Update", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Update Progress" });
  await dialog.getByRole("spinbutton").fill("300");
  await dialog.getByRole("button", { name: "Update", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  expect(progressPayload).toEqual({ current_value: 500 });
  await expect(page.getByRole("progressbar", { name: "Walk 1000 steps" })).toHaveAttribute("aria-valuenow", "50");
  await page.getByRole("button", { name: "Mark Complete", exact: true }).click();
  await expect(page.getByRole("button", { name: "Active (0)", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Completed (2)", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Team Fitness" })).toBeVisible();
});

test("Add Goal dialog stays keyboard accessible and preserves form fields", async ({ page }) => {
  await fixtures(page);
  let payload: any;
  await page.route("**/api/v1/wellness/goals", async route => {
    if (route.request().method() === "POST") { payload = route.request().postDataJSON(); await route.fulfill({ json: { success: true, data: { id: 101 } } }); }
    else await route.fulfill({ json: { success: true, data: [goal] } });
  });
  await page.goto("/wellness/my");
  const add = page.getByRole("button", { name: "Add Goal", exact: true });
  await add.click();
  await page.keyboard.press("Escape");
  await expect(add).toBeFocused();
  await add.click();
  const dialog = page.getByRole("dialog", { name: "Create Wellness Goal" });
  await dialog.getByLabel("Title *", { exact: true }).fill("Drink water");
  await dialog.getByLabel("Goal Type", { exact: true }).selectOption("water");
  await dialog.getByLabel("Target Value *", { exact: true }).fill("8");
  await expect(dialog.getByLabel("Unit *", { exact: true })).toHaveValue("glasses");
  await dialog.getByRole("button", { name: "Create Goal", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  expect(payload).toMatchObject({ title: "Drink water", goal_type: "water", target_value: 8, unit: "glasses", frequency: "daily" });
});

test("mobile sections reflow and allow only table-local horizontal scrolling", async ({ page }) => {
  await fixtures(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/wellness/my");
  await expect(page.getByRole("heading", { name: "My Wellness", exact: true })).toBeVisible();
  await expect(page.locator(".mywell-table-scroll")).toHaveCSS("overflow-x", "auto");
  const bounds = await page.locator(".my-wellness").boundingBox();
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Completed (1)", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Mindful Week" })).toBeVisible();
});
