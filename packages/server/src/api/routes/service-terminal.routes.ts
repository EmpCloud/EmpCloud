import { Router } from "express";
import { z } from "zod";
import { UserRole } from "@empcloud/shared";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/rbac.middleware.js";
import { getDB } from "../../db/connection.js";
import { AppError, ConflictError, ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from "../../utils/errors.js";
import { logger } from "../../utils/logger.js";
import { sendSuccess } from "../../utils/response.js";
import { activeMealSlot, readMealRules, readTerminalJson, updateMealRules } from "../../services/service-terminal-meals.js";
import {
  createDeviceToken, deviceTokenHash, notifyTerminalMapping, publishTerminalPunch,
  resolveTerminalDevice, terminalDefaults, terminalLocalDate, terminalsEnabled,
} from "../../services/service-terminal.service.js";

const router = Router();
const admin = Router();
const id = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const name = z.string().trim().min(1).max(100);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
});
const settingsSchema = z.object({
  cap_enabled: z.boolean(),
  daily_cap: z.number().int().min(1).max(1000),
  cooldown_enabled: z.boolean(),
  cooldown_minutes: z.number().int().min(1).max(1440),
  meal_slots_enabled: z.boolean().optional(),
  meal_slots: z.array(z.object({
    id: id.optional(), name,
    start: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
    end: z.string().regex(/^(?:(?:[01]\d|2[0-3]):[0-5]\d|24:00)$/),
  })).max(48).optional(),
});

type MealContext = { meal: { id: number; name: string } | null; meals_today: number; daily_cap: number | null };

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new ValidationError(result.error.issues.map((issue) => issue.message).join(", "));
  return result.data;
}

function response(res: import("express").Response, data: unknown) {
  return sendSuccess(res, data, res.statusCode);
}

admin.use(authenticate, requireRole(UserRole.ORG_ADMIN));
admin.get("/status", (req, res) => response(res, { enabled: terminalsEnabled(req.user!.org_id) }));
admin.use((req, _res, next) => {
  if (!terminalsEnabled(req.user!.org_id)) throw new ForbiddenError("Service terminals are disabled");
  next();
});

admin.get("/configuration", async (req, res) => {
  const organization_id = req.user!.org_id;
  const db = getDB();
  const [terminals, devices, stored] = await Promise.all([
    db("service_terminals").where({ organization_id }).select("id", "name", "archived_at").orderBy("name"),
    db("service_terminal_devices").where({ organization_id }).whereNull("revoked_at")
      .select("id", "name", "role", "terminal_id").orderBy("name"),
    db("service_terminal_settings").where({ organization_id }).first(),
  ]);
  const meals = readMealRules(stored?.meal_configuration);
  const settings = stored ? {
    cap_enabled: Boolean(stored.cap_enabled),
    daily_cap: stored.daily_cap,
    cooldown_enabled: Boolean(stored.cooldown_enabled),
    cooldown_minutes: stored.cooldown_minutes,
  } : terminalDefaults;
  return response(res, {
    terminals: terminals.filter(({ archived_at }) => !archived_at).map(({ id, name }) => ({ id, name })),
    archived_terminals: terminals.filter(({ archived_at }) => archived_at).map(({ id, name }) => ({ id, name })),
    devices, settings: {
    ...settings, meal_slots_enabled: meals.enabled, meal_slots: meals.slots,
  } });
});

admin.put("/settings", async (req, res) => {
  const organization_id = req.user!.org_id;
  const { meal_slots_enabled, meal_slots, ...settings } = parse(settingsSchema, req.body);
  const meals = await getDB().transaction(async (trx) => {
    await trx("organizations").where({ id: organization_id }).forUpdate().first("id");
    const stored = await trx("service_terminal_settings").where({ organization_id }).first("meal_configuration");
    const current = readMealRules(stored?.meal_configuration);
    const updated = updateMealRules(current, meal_slots_enabled ?? current.enabled, meal_slots ?? current.slots);
    await trx("service_terminal_settings").insert({
      organization_id, ...settings, meal_configuration: JSON.stringify(updated),
    }).onConflict("organization_id").merge();
    return updated;
  });
  return response(res, { ...settings, meal_slots_enabled: meals.enabled, meal_slots: meals.slots });
});

admin.post("/terminals", async (req, res) => {
  const body = parse(z.object({ name }), req.body);
  const terminal = await getDB().transaction(async (trx) => {
    const organization_id = req.user!.org_id;
    await trx("organizations").where({ id: organization_id }).forUpdate().first("id");
    if (await trx("service_terminals").where({ organization_id, name: body.name }).first("id")) {
      throw new ConflictError("A terminal with that name already exists");
    }
    const [terminalId] = await trx("service_terminals").insert({ organization_id, name: body.name });
    return { id: terminalId, name: body.name };
  });
  return response(res.status(201), terminal);
});

admin.post("/devices", async (req, res) => {
  const body = parse(z.object({ name, role: z.enum(["primary", "secondary"]) }), req.body);
  const token = createDeviceToken();
  const [deviceId] = await getDB()("service_terminal_devices").insert({
    organization_id: req.user!.org_id, ...body, token_hash: deviceTokenHash(token),
  });
  res.set("Cache-Control", "no-store");
  return response(res.status(201), { id: deviceId, ...body, token });
});

admin.patch("/terminals/:id", async (req, res) => {
  const terminalId = parse(id, req.params.id);
  const organization_id = req.user!.org_id;
  const body = parse(z.object({ name }), req.body);
  const { terminal, devices } = await getDB().transaction(async (trx) => {
    await trx("organizations").where({ id: organization_id }).forUpdate().first("id");
    const query = trx("service_terminals").where({ organization_id, id: terminalId }).whereNull("archived_at");
    if (!await query.clone().first("id")) throw new NotFoundError("Terminal");
    if (await trx("service_terminals").where({ organization_id, name: body.name })
      .whereNot("id", terminalId).first("id")) {
      throw new ConflictError("A terminal with that name already exists");
    }
    await query.update({ name: body.name });
    const devices = await trx("service_terminal_devices").where({ organization_id, terminal_id: terminalId })
      .whereNull("revoked_at").select("id", "terminal_id");
    return { terminal: { id: terminalId, name: body.name }, devices };
  });
  devices.forEach(notifyTerminalMapping);
  return response(res, terminal);
});

admin.delete("/terminals/:id", async (req, res) => {
  const terminal_id = parse(id, req.params.id);
  const organization_id = req.user!.org_id;
  const devices = await getDB().transaction(async (trx) => {
    await trx("organizations").where({ id: organization_id }).forUpdate().first("id");
    const updated = await trx("service_terminals").where({ organization_id, id: terminal_id })
      .whereNull("archived_at").update({ archived_at: new Date() });
    if (!updated) throw new NotFoundError("Terminal");
    const assigned = trx("service_terminal_devices").where({ organization_id, terminal_id });
    const previous = await assigned.clone().whereNull("revoked_at").select("id", "terminal_id");
    await assigned.update({ terminal_id: null });
    return previous;
  });
  devices.forEach(notifyTerminalMapping);
  return response(res, null);
});

admin.put("/terminals/:id/devices", async (req, res) => {
  const terminal_id = parse(id, req.params.id);
  const organization_id = req.user!.org_id;
  const { primary_id, secondary_ids } = parse(z.object({
    primary_id: id.nullable(),
    secondary_ids: z.array(id).max(500),
  }), req.body);
  const changed = await getDB().transaction(async (trx) => {
    await trx("organizations").where({ id: organization_id }).forUpdate().first("id");
    if (!await trx("service_terminals").where({ organization_id, id: terminal_id }).whereNull("archived_at").first("id")) {
      throw new NotFoundError("Terminal");
    }
    const selectedIds = [...new Set(secondary_ids)];
    if (primary_id !== null) selectedIds.push(primary_id);
    const selected = await trx("service_terminal_devices").where({ organization_id })
      .whereNull("revoked_at").whereIn("id", selectedIds).select("id", "role", "terminal_id");
    if (selected.length !== selectedIds.length ||
      selected.some((device) => device.role !== (Number(device.id) === primary_id ? "primary" : "secondary"))) {
      throw new ValidationError("Select registered devices with the correct roles");
    }
    const removed = await trx("service_terminal_devices").where({ organization_id, terminal_id })
      .whereNotIn("id", selectedIds).whereNull("revoked_at").select("id", "terminal_id");
    await trx("service_terminal_devices").where({ organization_id, terminal_id })
      .whereIn("id", removed.map((device) => device.id)).update({ terminal_id: null });
    await trx("service_terminal_devices").where({ organization_id }).whereIn("id", selectedIds).update({ terminal_id });
    return [...removed, ...selected.filter((device) => Number(device.terminal_id) !== terminal_id)];
  });
  changed.forEach(notifyTerminalMapping);
  return response(res, null);
});

admin.delete("/devices/:id", async (req, res) => {
  const organization_id = req.user!.org_id;
  const deviceId = parse(id, req.params.id);
  const device = await getDB().transaction(async (trx) => {
    await trx("organizations").where({ id: organization_id }).forUpdate().first("id");
    const query = trx("service_terminal_devices").where({ id: deviceId, organization_id }).whereNull("revoked_at");
    const row = await query.clone().first("id", "terminal_id");
    if (!row) throw new NotFoundError("Device");
    await query.update({ revoked_at: new Date(), terminal_id: null });
    return row;
  });
  notifyTerminalMapping(device);
  return response(res, null);
});

admin.get("/activity", async (req, res) => {
  const filters = parse(z.object({
    from: date.optional(), to: date.optional(),
    terminal_id: id.optional(), employee: z.string().trim().max(128).optional(),
    before: id.optional(),
  }), req.query);
  if (filters.from && filters.to && filters.from > filters.to) throw new ValidationError("Invalid date range");
  const db = getDB();
  const organization = await db("organizations").where({ id: req.user!.org_id }).first("timezone");
  const query = db("service_terminal_punches as p")
    .leftJoin("users as u", function () {
      this.on("u.id", "p.user_id").andOn("u.organization_id", "p.organization_id");
    })
    .join("service_terminals as t", function () {
      this.on("t.id", "p.terminal_id").andOn("t.organization_id", "p.organization_id");
    })
    .where("p.organization_id", req.user!.org_id)
    .orderBy("p.id", "desc").limit(101)
    .select("p.id", "p.user_id", "p.local_date", "p.verified_at_ms",
      "t.name as terminal_name", "u.first_name", "u.last_name", "u.email", "p.meal_context");
  if (filters.from) query.where("p.local_date", ">=", filters.from);
  if (filters.to) query.where("p.local_date", "<=", filters.to);
  if (filters.terminal_id) query.where("p.terminal_id", filters.terminal_id);
  if (filters.employee) {
    const search = `%${filters.employee}%`;
    query.where((q) => q.whereLike("u.email", search).orWhereLike("u.emp_code", search)
      .orWhereRaw("CONCAT_WS(' ', u.first_name, u.last_name) LIKE ?", [search]));
  }
  if (filters.before) query.where("p.id", "<", filters.before);
  const rows = await query;
  return response(res, {
    punches: rows.slice(0, 100).map(({ meal_context, ...row }) => ({
      ...row, meal: readTerminalJson<MealContext>(meal_context)?.meal ?? null,
    })),
    next: rows.length > 100 ? rows[99].id : null,
    timezone: organization?.timezone || "UTC",
  });
});

router.use("/admin", admin);

async function authenticatedDevice(header: string | undefined) {
  const device = await resolveTerminalDevice(header?.startsWith("Bearer ") ? header.slice(7) : null);
  if (!device) throw new UnauthorizedError("Invalid terminal device credential");
  return device;
}

async function pairedDevice(header: string | undefined) {
  const device = await authenticatedDevice(header);
  if (!device.terminal_id) throw new ForbiddenError("Device is not assigned to a terminal");
  return device;
}

async function terminalDay(organizationId: number) {
  const db = getDB();
  const [{ timezone }, stored] = await Promise.all([
    db("organizations").where({ id: organizationId }).first("timezone"),
    db("service_terminal_settings").where({ organization_id: organizationId }).first(),
  ]);
  const now = Date.now();
  const settings = stored ?? terminalDefaults;
  const rules = readMealRules(stored?.meal_configuration);
  return {
    date: terminalLocalDate(now, timezone),
    rules,
    current: activeMealSlot(rules, now, timezone),
    daily_cap: settings.cap_enabled ? Number(settings.daily_cap) : null,
  };
}

router.get("/device", async (req, res) => {
  const device = await authenticatedDevice(req.headers.authorization);
  const terminal = device.terminal_id ? await getDB()("service_terminals")
    .where({ organization_id: device.organization_id, id: device.terminal_id }).first("id", "name") : null;
  res.set("Cache-Control", "no-store");
  return response(res, { id: device.id, role: device.role, name: device.name, terminal: terminal ?? null });
});

router.get("/device/faces", async (req, res) => {
  const device = await authenticatedDevice(req.headers.authorization);
  if (device.role !== "primary" || !device.terminal_id) {
    throw new ForbiddenError("Only paired primary devices may load face enrollments");
  }
  const { after } = parse(z.object({ after: id.optional() }), req.query);
  const faces = await getDB()("biometric_legacy_credentials as b")
    .join("users as u", function () {
      this.on("b.user_id", "u.id").andOn("b.organization_id", "u.organization_id");
    })
    .where({ "b.organization_id": device.organization_id, "u.status": 1 })
    .where("u.id", ">", after ?? 0)
    .whereNotNull("b.face_url").whereNot("b.face_url", "")
    .orderBy("u.id", "asc").limit(201).select("u.id", "b.updated_at");
  res.set("Cache-Control", "no-store");
  return response(res, {
    faces: faces.slice(0, 200).map((face) => ({
      id: face.id,
      face: `/api/v3/biometric/face/${face.id}.jpg?v=${new Date(face.updated_at).getTime()}`,
    })),
    next: faces.length > 200 ? faces[199].id : null,
  });
});

router.get("/device/meals", async (req, res) => {
  const device = await pairedDevice(req.headers.authorization);
  const { date, rules, current } = await terminalDay(Number(device.organization_id));
  res.set("Cache-Control", "no-store");
  return response(res, { date, enabled: rules.enabled, slots: rules.enabled ? rules.slots : [], current });
});

router.get("/device/summary", async (req, res) => {
  const device = await pairedDevice(req.headers.authorization);
  const organization_id = Number(device.organization_id);
  const { after } = parse(z.object({ after: id.optional() }), req.query);
  const { date, rules, daily_cap } = await terminalDay(organization_id);
  const db = getDB();
  const rows = await db("users as u").leftJoin("biometric_legacy_credentials as b", function () {
    this.on("b.user_id", "u.id").andOn("b.organization_id", "u.organization_id");
  }).where({ "u.organization_id": organization_id, "u.status": 1 })
    .where("u.id", ">", after ?? 0).orderBy("u.id", "asc").limit(201)
    .select("u.id", "u.first_name", "u.last_name", "b.face_url");
  const page = rows.slice(0, 200);
  const counts = await db("service_terminal_punches").where({ organization_id, local_date: date })
    .whereIn("user_id", page.map(({ id }) => id)).groupBy("user_id", "meal_slot_id")
    .select("user_id", "meal_slot_id")
    .count<{ user_id: number | string; meal_slot_id: number | null; count: number | string }[]>({ count: "*" });
  const byUser = new Map<number, { meals_today: number; slots_taken: number[] }>();
  for (const row of counts) {
    const key = Number(row.user_id);
    const totals = byUser.get(key) ?? { meals_today: 0, slots_taken: [] };
    totals.meals_today += Number(row.count);
    if (row.meal_slot_id !== null) totals.slots_taken.push(Number(row.meal_slot_id));
    byUser.set(key, totals);
  }
  res.set("Cache-Control", "no-store");
  return response(res, {
    date, daily_cap, slots: rules.enabled ? rules.slots : [],
    employees: page.map(({ face_url, ...employee }) => {
      const totals = byUser.get(Number(employee.id)) ?? { meals_today: 0, slots_taken: [] };
      return { ...employee, ...totals,
        photo_url: face_url ? `/api/v3/biometric/face/${employee.id}.jpg` : null,
        remaining: daily_cap === null ? null : Math.max(0, daily_cap - totals.meals_today),
      };
    }),
    next: rows.length > 200 ? page[199].id : null,
  });
});

router.post("/device/punches/rejections", async (req, res) => {
  const device = await pairedDevice(req.headers.authorization);
  if (device.role !== "primary") throw new ForbiddenError("Only primary devices may report unmatched faces");
  const { request_id, reason } = parse(z.object({
    request_id: z.string().uuid(), reason: z.literal("UNKNOWN_PERSON"),
  }), req.body);
  const current = await getDB()("service_terminal_devices")
    .where({ id: device.id, organization_id: device.organization_id }).whereNull("revoked_at").first("terminal_id");
  if (!current?.terminal_id) throw new ForbiddenError("Device is not assigned to a terminal");
  const terminalId = Number(current.terminal_id);
  await publishTerminalPunch(Number(device.organization_id), terminalId, "punch:rejected", {
    request_id, terminal_id: terminalId, code: reason, message: "Face not recognized",
    rejected_at_ms: Date.now(), employee: null, meal: null, meals_today: null, daily_cap: null,
  });
  return response(res.status(202), null);
});

router.post("/device/punches", async (req, res) => {
  const device = await authenticatedDevice(req.headers.authorization);
  if (device.role !== "primary") throw new ForbiddenError("Only primary devices may submit scans");
  const { face, request_id } = parse(z.object({ face: id, request_id: z.string().uuid() }), req.body);
  const organization_id = Number(device.organization_id);
  const result = await getDB().transaction(async (trx) => {
    const org = await trx("organizations").where({ id: organization_id }).forUpdate().first("timezone");
    const current = await trx("service_terminal_devices").where({ id: device.id, organization_id })
      .whereNull("revoked_at").first("terminal_id");
    if (!org || !current?.terminal_id) throw new ForbiddenError("Device is not assigned to a terminal");
    const terminal_id = Number(current.terminal_id);
    const punchQuery = trx("service_terminal_punches").where({ organization_id, user_id: face });
    const previous = await trx("service_terminal_punches").where({
      organization_id, device_id: device.id, request_id,
    }).first();
    if (previous && (Number(previous.user_id) !== face || Number(previous.terminal_id) !== terminal_id)) {
      throw new ConflictError("Scan identifier has already been used");
    }
    const employee = await trx("users as u")
      .join("biometric_legacy_credentials as b", function () {
        this.on("b.user_id", "u.id").andOn("b.organization_id", "u.organization_id");
      })
      .where({ "u.id": face, "u.organization_id": organization_id, "u.status": 1 })
      .whereNotNull("b.face_url").whereNot("b.face_url", "")
      .first("u.id", "u.first_name", "u.last_name", "u.email");
    if (!employee) throw new NotFoundError("Active employee with an enrolled face");
    const display = { ...employee, photo_url: `/api/v3/biometric/face/${employee.id}.jpg` };
    if (previous) {
      const { meal_context, meal_slot_id: _slotId, ...row } = previous;
      const snapshot = readTerminalJson<MealContext>(meal_context);
      const historical = snapshot ? null : await punchQuery.clone().where({ local_date: row.local_date })
        .where("id", "<=", row.id).count({ count: "*" }).first();
      return { status: "replay" as const, punch: { ...row, employee: display,
        ...(snapshot ?? { meal: null, meals_today: Number(historical?.count ?? 0), daily_cap: null }),
      } };
    }
    const stored = await trx("service_terminal_settings").where({ organization_id }).first();
    const settings = stored ?? terminalDefaults;
    const rules = readMealRules(stored?.meal_configuration);
    const verified_at_ms = Date.now();
    const local_date = terminalLocalDate(verified_at_ms, org.timezone);
    const slot = activeMealSlot(rules, verified_at_ms, org.timezone);
    const meal = slot && { id: slot.id, name: slot.name };
    const daily_cap = settings.cap_enabled ? Number(settings.daily_cap) : null;
    const dayQuery = punchQuery.clone().where({ local_date });
    const total = await dayQuery.clone().count({ count: "*" }).first();
    const meals_today = Number(total?.count ?? 0);
    function reject(code: string, message: string) {
      return { status: "rejected" as const, rejection: {
        request_id, terminal_id, code, message, rejected_at_ms: verified_at_ms,
        employee: display, meal, meals_today, daily_cap,
      } };
    }
    if (rules.enabled && !meal) return reject("TERMINAL_NO_ACTIVE_SLOT", "No meal is being served now");
    if (meal && await dayQuery.clone().where("meal_slot_id", meal.id).first("id")) {
      return reject("TERMINAL_SLOT_TAKEN", `${meal.name} already taken`);
    }
    if (settings.cooldown_enabled) {
      const since = verified_at_ms - settings.cooldown_minutes * 60_000;
      const recent = await punchQuery.clone().where("verified_at_ms", ">", since).first("id");
      if (recent) return reject("TERMINAL_COOLDOWN", "Please wait before scanning again");
    }
    if (daily_cap !== null && meals_today >= daily_cap) {
      return reject("TERMINAL_DAILY_CAP", "Daily terminal scan limit reached");
    }
    const context: MealContext = { meal, meals_today: meals_today + 1, daily_cap };
    const row = { organization_id, terminal_id, device_id: device.id, request_id,
      user_id: face, local_date, verified_at_ms };
    const [punchId] = await trx("service_terminal_punches").insert({
      ...row, meal_slot_id: meal?.id ?? null, meal_context: JSON.stringify(context),
    });
    return { status: "accepted" as const, punch: { id: punchId, ...row, employee: display, ...context } };
  });
  if (result.status === "rejected") {
    const { rejection } = result;
    void publishTerminalPunch(organization_id, rejection.terminal_id, "punch:rejected", rejection)
      .catch((error) => logger.error("Terminal rejection notification failed", error));
    const { code, message, ...details } = rejection;
    throw new AppError(message, 409, code, details);
  }
  if (result.status === "accepted") {
    void publishTerminalPunch(organization_id, Number(result.punch.terminal_id), "punch:verified", result.punch)
      .catch((error) => logger.error("Terminal punch notification failed", error));
  }
  return response(res, result.punch);
});

export default router;
