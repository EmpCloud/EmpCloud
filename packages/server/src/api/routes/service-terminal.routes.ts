import { Router } from "express";
import { z } from "zod";
import { UserRole } from "@empcloud/shared";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/rbac.middleware.js";
import { getDB } from "../../db/connection.js";
import { AppError, ConflictError, ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from "../../utils/errors.js";
import { logger } from "../../utils/logger.js";
import { sendSuccess } from "../../utils/response.js";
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
});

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
    db("service_terminals").where({ organization_id }).select("id", "name").orderBy("name"),
    db("service_terminal_devices").where({ organization_id }).whereNull("revoked_at")
      .select("id", "name", "role", "terminal_id").orderBy("name"),
    db("service_terminal_settings").where({ organization_id }).first(),
  ]);
  return response(res, { terminals, devices, settings: stored ? {
    cap_enabled: Boolean(stored.cap_enabled),
    daily_cap: stored.daily_cap,
    cooldown_enabled: Boolean(stored.cooldown_enabled),
    cooldown_minutes: stored.cooldown_minutes,
  } : terminalDefaults });
});

admin.put("/settings", async (req, res) => {
  const organization_id = req.user!.org_id;
  const settings = parse(settingsSchema, req.body);
  await getDB().transaction(async (trx) => {
    await trx("organizations").where({ id: organization_id }).forUpdate().first("id");
    await trx("service_terminal_settings").insert({ organization_id, ...settings }).onConflict("organization_id").merge();
  });
  return response(res, settings);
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

admin.put("/terminals/:id/devices", async (req, res) => {
  const terminal_id = parse(id, req.params.id);
  const organization_id = req.user!.org_id;
  const { primary_id, secondary_ids } = parse(z.object({
    primary_id: id.nullable(),
    secondary_ids: z.array(id).max(500),
  }), req.body);
  const changed = await getDB().transaction(async (trx) => {
    await trx("organizations").where({ id: organization_id }).forUpdate().first("id");
    if (!await trx("service_terminals").where({ organization_id, id: terminal_id }).first("id")) {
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
      "t.name as terminal_name", "u.first_name", "u.last_name", "u.email");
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
    punches: rows.slice(0, 100),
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
    if (previous) return { punch: { ...previous, employee: display }, replay: true };
    const settings = await trx("service_terminal_settings").where({ organization_id }).first() ?? terminalDefaults;
    const verified_at_ms = Date.now();
    const local_date = terminalLocalDate(verified_at_ms, org.timezone);
    if (settings.cap_enabled) {
      const total = await punchQuery.clone().where({ local_date }).count({ count: "*" }).first();
      if (Number(total?.count) >= settings.daily_cap) {
        throw new AppError("Daily terminal scan limit reached", 409, "TERMINAL_DAILY_CAP");
      }
    }
    if (settings.cooldown_enabled) {
      const since = verified_at_ms - settings.cooldown_minutes * 60_000;
      const recent = await punchQuery.clone().where("verified_at_ms", ">", since).first("id");
      if (recent) throw new AppError("Please wait before scanning again", 409, "TERMINAL_COOLDOWN");
    }
    const row = { organization_id, terminal_id, device_id: device.id, request_id,
      user_id: face, local_date, verified_at_ms };
    const [punchId] = await trx("service_terminal_punches").insert(row);
    return { punch: { id: punchId, ...row, employee: display }, replay: false };
  });
  if (!result.replay) {
    void publishTerminalPunch(organization_id, Number(result.punch.terminal_id), result.punch)
      .catch((error) => logger.error("Terminal punch notification failed", error));
  }
  return response(res, result.punch);
});

export default router;
