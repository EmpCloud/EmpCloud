import { describe, expect, it } from "vitest";
import { activeMealSlot, readMealRules, updateMealRules } from "../services/service-terminal-meals.js";

describe("terminal meal windows", () => {
  it("uses the organization timezone and switches slots at an adjacent boundary", () => {
    const rules = updateMealRules(readMealRules(null), true, [
      { name: "Breakfast", start: "08:00", end: "12:00" },
      { name: "Lunch", start: "12:00", end: "15:00" },
    ]);
    expect(activeMealSlot(rules, Date.parse("2026-12-16T06:29:59Z"), "Asia/Kolkata")?.name).toBe("Breakfast");
    expect(activeMealSlot(rules, Date.parse("2026-12-16T06:30:00Z"), "Asia/Kolkata")?.name).toBe("Lunch");
    expect(activeMealSlot(rules, Date.parse("2026-12-16T10:00:00Z"), "Asia/Kolkata")).toBeNull();
  });

  it("rejects overlaps and enabled rules without configuration", () => {
    const original = readMealRules(null);
    expect(() => updateMealRules(original, true, [])).toThrow("Configure at least one");
    expect(() => updateMealRules(original, true, [
      { name: "Lunch", start: "12:00", end: "14:00" },
      { name: "Snack", start: "13:30", end: "16:00" },
    ])).toThrow("cannot overlap");
  });

  it("keeps IDs across edits and does not reuse a removed slot ID", () => {
    const original = updateMealRules(readMealRules(null), true, [{ name: "Dinner", start: "18:00", end: "24:00" }]);
    const edited = updateMealRules(original, false, [{ ...original.slots[0], name: "Supper" }]);
    expect(edited.slots[0].id).toBe(original.slots[0].id);
    expect(activeMealSlot(edited, Date.parse("2026-12-16T21:00:00Z"), "UTC")).toBeNull();
    const removed = updateMealRules(edited, false, []);
    const replacement = updateMealRules(removed, true, [{ name: "Supper", start: "18:00", end: "24:00" }]);
    expect(replacement.slots[0].id).not.toBe(original.slots[0].id);
  });
});
