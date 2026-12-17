import { test, expect, type Page } from "@playwright/test";

// This suite uses a real login-page session and mocks only biometric settings.
// It never changes a real account's liveness configuration.
test.use({ baseURL: process.env.PLAYWRIGHT_BASE_URL || "https://test-empcloud.empcloud.com" });

test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(process.env.TEST_USER_EMAIL || "ananya@technova.in");
  await page.locator('input[name="password"]').fill(process.env.TEST_USER_PASSWORD || "Welcome@123");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL((url) => !url.pathname.includes("/login"));
});

async function mockSettings(page: Page, initial = { enabled: true, level: "moderate" }) {
  let settings = { ...initial };
  const requests: unknown[] = [];
  const failures = { save: false };
  await page.route("**/api/v3/biometric/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith("/liveness-settings")) {
      if (request.method() === "PUT") {
        const body = request.postDataJSON();
        requests.push(body);
        if (failures.save) return route.fulfill({ json: { code: 500, message: "Could not save test settings" } });
        settings = { enabled: body.enabled, level: body.enabled ? body.level : "low" };
      }
      return route.fulfill({ json: { code: 200, data: settings } });
    }
    expect(request.method()).toBe("GET");
    return route.fulfill({ json: { code: 200, data: path.endsWith("/status") ? { status: "true" } : [] } });
  });
  await page.goto("/biometrics/kiosk-pin");
  return { requests, failures };
}

test("loads the saved high sensitivity without writing settings", async ({ page }) => {
  const { requests } = await mockSettings(page, { enabled: true, level: "high" });
  await expect(page.getByRole("slider", { name: "Sensitivity Level" })).toHaveValue("2");
  await expect(page.getByRole("slider")).toHaveAttribute("aria-valuetext", "High");
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  expect(requests).toHaveLength(0);
});

test("saves all three levels only after an explicit Save", async ({ page }) => {
  const { requests } = await mockSettings(page);
  for (const [index, level] of ["low", "moderate", "high"].entries()) {
    await page.getByRole("button", { name: level[0].toUpperCase() + level.slice(1), exact: true }).click();
    expect(requests).toHaveLength(index);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect.poll(() => requests.length).toBe(index + 1);
    expect(requests[index]).toEqual({ enabled: true, level });
    await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  }
});

test("keeps detection enabled and preserves the selected level after a failed save", async ({ page }) => {
  const { failures } = await mockSettings(page);
  failures.save = true;
  const slider = page.getByRole("slider");
  await slider.focus();
  await slider.press("End");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Could not save test settings");
  await expect(page.getByLabel("Enable Liveness", { exact: true })).toBeChecked();
  await expect(slider).toHaveValue("2");
  failures.save = false;
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Liveness settings saved." })).toBeVisible();
});

test("retains immediate toggle saving and hides sensitivity while disabled", async ({ page }) => {
  const { requests } = await mockSettings(page, { enabled: true, level: "high" });
  const toggle = page.getByLabel("Enable Liveness", { exact: true });
  await expect(page.getByRole("slider")).toHaveValue("2");
  await toggle.focus();
  await toggle.press("Space");
  await expect(page.getByRole("slider")).toHaveCount(0);
  await expect.poll(() => requests.length).toBe(1);
  await expect(toggle).toBeEnabled();
  await toggle.press("Space");
  await expect(page.getByRole("slider")).toHaveValue("1");
  await expect.poll(() => requests.length).toBe(2);
  expect(requests[1]).toEqual({ enabled: true, level: "moderate" });
});
