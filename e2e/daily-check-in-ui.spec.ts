import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(process.env.TEST_USER_EMAIL || "ananya@technova.in");
  await page.locator('input[name="password"]').fill(process.env.TEST_USER_PASSWORD || "Welcome@123");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(url => !url.pathname.includes("/login"));
});

// Mock only wellness responses after real login. These tests never create
// actual check-ins or alter an employee's wellness history.
test("keyboard choices submit the existing API contract and show completion", async ({ page }) => {
  await page.route("**/api/v1/wellness/check-ins**", route => route.fulfill({ json: { success: true, data: [] } }));
  let payload: unknown;
  await page.route("**/api/v1/wellness/check-in", async route => {
    payload = route.request().postDataJSON();
    await route.fulfill({ json: { success: true, data: { id: "test-only" } } });
  });
  await page.goto("/wellness/check-in");
  await expect(page.getByRole("button", { name: "Submit Check-in", exact: true })).toBeDisabled();
  await page.getByRole("radio", { name: "Good", exact: true }).check();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Okay", exact: true })).toBeChecked();
  await page.getByRole("radio", { name: "3", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "4", exact: true })).toBeChecked();
  await page.getByLabel("Sleep (hours)", { exact: true }).fill("7.5");
  await page.getByLabel("Exercise (minutes)", { exact: true }).fill("30");
  await page.getByLabel("Notes (optional)", { exact: true }).fill("Feeling rested");
  await page.getByRole("button", { name: "Submit Check-in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Check-in Complete!" })).toBeVisible();
  expect(payload).toEqual({ mood: "okay", energy_level: 4, sleep_hours: 7.5, exercise_minutes: 30, notes: "Feeling rested" });
});

test("an existing daily entry prevents another submission", async ({ page }) => {
  await page.route("**/api/v1/wellness/check-ins**", route => route.fulfill({ json: { success: true, data: [{ id: "existing-entry", mood: "good" }] } }));
  await page.goto("/wellness/check-in");
  await expect(page.getByRole("heading", { name: "You've checked in today" })).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Submit Check-in", exact: true })).toHaveCount(0);
});

test("initial query failures require a safe retry before opening the form", async ({ page }) => {
  let fail = true;
  await page.route("**/api/v1/wellness/check-ins**", route => {
    return route.fulfill(fail ? { status: 500, json: { success: false } } : { json: { success: true, data: [] } });
  });
  await page.goto("/wellness/check-in");
  await expect(page.getByRole("alert").filter({ hasText: "We could not check" })).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole("button", { name: "Submit Check-in", exact: true })).toHaveCount(0);
  fail = false;
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Daily Check-in", exact: true })).toBeVisible();
});

test("mobile layout retains inputs after submission failure", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/v1/wellness/check-ins**", route => route.fulfill({ json: { success: true, data: [] } }));
  await page.route("**/api/v1/wellness/check-in", route => route.fulfill({ status: 500, json: { success: false } }));
  await page.goto("/wellness/check-in");
  await page.getByRole("radio", { name: "Great", exact: true }).check();
  await page.getByLabel("Sleep (hours)", { exact: true }).fill("8");
  await page.getByLabel("Notes (optional)", { exact: true }).fill("Keep my note");
  await page.getByRole("button", { name: "Submit Check-in", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Check-in failed" })).toBeVisible();
  await expect(page.getByLabel("Notes (optional)", { exact: true })).toHaveValue("Keep my note");
  await expect(page.getByRole("radio", { name: "Great", exact: true })).toBeChecked();
  const bounds = await page.locator(".daily-check-in").boundingBox();
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
  await expect(page.getByRole("button", { name: "Submit Check-in", exact: true })).toBeEnabled();
});
