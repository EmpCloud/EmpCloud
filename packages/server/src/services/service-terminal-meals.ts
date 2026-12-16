import { ValidationError } from "../utils/errors.js";

export type MealSlot = { id: number; name: string; start: string; end: string };
type MealRules = { enabled: boolean; slots: MealSlot[]; nextId: number };

export function readTerminalJson<T>(value: T | string | null | undefined): T | null {
  return typeof value === "string" ? JSON.parse(value) as T : value ?? null;
}

export function readMealRules(value: MealRules | string | null | undefined): MealRules {
  return readTerminalJson(value) ?? { enabled: false, slots: [], nextId: 1 };
}

export function updateMealRules(
  current: MealRules,
  enabled: boolean,
  requested: (Omit<MealSlot, "id"> & { id?: number })[],
): MealRules {
  const ordered = [...requested].sort((a, b) => a.start.localeCompare(b.start));
  if (enabled && !ordered.length) throw new ValidationError("Configure at least one meal slot");
  const existing = new Set(current.slots.map(({ id }) => id));
  const seen = new Set<number>();
  let nextId = current.nextId;
  const slots = ordered.map((slot, index) => {
    if (slot.start >= slot.end || (index > 0 && ordered[index - 1].end > slot.start)) {
      throw new ValidationError("Meal windows must be ordered and cannot overlap");
    }
    const id = slot.id ?? nextId++;
    if (slot.id !== undefined && (!existing.has(id) || seen.has(id))) {
      throw new ValidationError("Unknown or repeated meal slot ID");
    }
    seen.add(id);
    return { ...slot, id };
  });
  return { enabled, slots, nextId };
}

export function activeMealSlot(rules: MealRules, timestamp: number, timezone: string | null): MealSlot | null {
  if (!rules.enabled) return null;
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone || "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(timestamp);
  return rules.slots.find(({ start, end }) => start <= time && time < end) ?? null;
}
