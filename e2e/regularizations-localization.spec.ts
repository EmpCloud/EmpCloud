import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(process.env.TEST_USER_EMAIL || "ananya@technova.in");
  await page.locator('input[name="password"]').fill(process.env.TEST_USER_PASSWORD || "Welcome@123");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(url => !url.pathname.includes("/login"));
});



test("German labels, percentages, weekdays and timezone-aware times follow the selected language", async ({ page }) => {
  await page.route("**/api/v1/attendance/regularizations**", route => {
    const url = new URL(route.request().url());
    const total = url.searchParams.get("status") === "approved" ? 32 : url.searchParams.get("status") === "rejected" ? 15 : url.searchParams.get("status") === "pending" ? 4 : 51;
    return route.fulfill({ json: { success: true, data: [{ id: 12, date: "2026-07-13", status: "pending", reason: "Test request", first_name: "Test", last_name: "Employee", requested_check_in: "2026-07-13T08:30:00Z", requested_check_out: "2026-07-13T16:00:00Z", location_timezone: "Asia/Kolkata" }], meta: { total, page: 1, total_pages: 1 } } });
  });
  await page.goto("/attendance/regularizations");
  await page.getByRole("button", { name: "Change language", exact: true }).click();
  await page.getByRole("menuitemradio", { name: /Deutsch/ }).click();
  await expect(page.getByText("Genehmigte Anträge", { exact: true })).toBeVisible();
  await expect(page.getByText("63 % der Gesamtzahl", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Filter anwenden" })).toBeVisible();
  await expect(page.getByPlaceholder("Nach Mitarbeitername, E-Mail oder Personalnummer suchen…")).toBeVisible();
  await expect(page.getByRole("option", { name: "Datum (neueste zuerst)" })).toHaveCount(1);
  await expect(page.getByRole("cell", { name: /13\.07\.2026/ })).toContainText("Mo");
  await expect(page.getByRole("cell", { name: /14:00:00/ })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Antrag 12 auswählen", exact: true })).toBeVisible();
});
