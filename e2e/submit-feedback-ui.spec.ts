import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(process.env.TEST_USER_EMAIL || "ananya@technova.in");
  await page.locator('input[name="password"]').fill(process.env.TEST_USER_PASSWORD || "Welcome@123");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(url => !url.pathname.includes("/login"));
});


test("validates required fields, clears values, and submits the intended payload", async ({ page }) => {
  let payload: unknown;
  await page.route(/\/api\/v1\/feedback$/, async route => { payload = route.request().postDataJSON(); await route.fulfill({ json: { success: true, data: { id: 900 } } }); });
  await page.goto("/feedback/submit");
  await page.getByRole("button", { name: "Submit Feedback", exact: true }).click();
  await expect(page.getByLabel("Subject", { exact: false })).toBeFocused();
  await expect(page.getByRole("alert")).toHaveCount(2);
  await page.getByLabel("Subject", { exact: false }).fill("Review our workspace");
  await page.getByLabel("Message", { exact: false }).fill("Please improve the quiet spaces.");
  await page.getByRole("checkbox", { name: "Mark as urgent" }).check();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(page.getByLabel("Subject", { exact: false })).toHaveValue("");
  await expect(page.getByRole("checkbox", { name: "Mark as urgent" })).not.toBeChecked();
  await page.getByLabel("Category", { exact: false }).selectOption("safety");
  await page.getByLabel("Subject", { exact: false }).fill("  Safer access  ");
  await page.getByLabel("Message", { exact: false }).fill("  Please check the entry ramp.  ");
  await page.getByRole("checkbox", { name: "Mark as urgent" }).check();
  await page.screenshot({ path: "e2e/screenshots/submit-feedback-desktop.png", fullPage: true });
  await page.getByRole("button", { name: "Submit Feedback", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Feedback Submitted" })).toBeFocused();
  expect(payload).toEqual({ category: "safety", subject: "Safer access", message: "Please check the entry ramp.", is_urgent: true, is_anonymous: true });
  await page.getByRole("button", { name: "Submit Another" }).click();
  await expect(page.getByLabel("Subject", { exact: false })).toHaveValue("");
});
test("mobile error retains entered feedback and allows retry", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let failed = true;
  await page.route(/\/api\/v1\/feedback$/, route => route.fulfill(failed ? { status: 500, json: { success: false } } : { json: { success: true, data: { id: 901 } } }));
  await page.goto("/feedback/submit");
  await page.getByLabel("Subject", { exact: false }).fill("My suggestion");
  await page.getByLabel("Message", { exact: false }).fill("Make the office more accessible.");
  await page.getByRole("button", { name: "Submit Feedback", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Failed to submit");
  await expect(page.getByLabel("Subject", { exact: false })).toHaveValue("My suggestion");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  failed = false;
  await page.getByRole("button", { name: "Submit Feedback", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Feedback Submitted" })).toBeVisible();
});
