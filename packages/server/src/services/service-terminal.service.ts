import { createHash, randomBytes } from "node:crypto";
import type { Server } from "socket.io";
import { getDB } from "../db/connection.js";
import { evaluateOrganizationAccess } from "./auth/organization-access-policy.service.js";

export const terminalDefaults = {
  cap_enabled: true,
  daily_cap: 3,
  cooldown_enabled: true,
  cooldown_minutes: 10,
};

export function terminalsEnabled(organizationId: number): boolean {
  return organizationId > 0 &&
    (process.env.SERVICE_TERMINAL_ORG_IDS ?? "").split(",").some((id) => id.trim() === String(organizationId));
}

export function deviceTokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createDeviceToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function resolveTerminalDevice(token: unknown) {
  if (typeof token !== "string" || !/^[\w-]{43}$/.test(token)) return null;
  const device = await getDB()("service_terminal_devices")
    .where({ token_hash: deviceTokenHash(token) })
    .whereNull("revoked_at")
    .select("id", "name", "role", "organization_id", "terminal_id")
    .first();
  if (!device || !terminalsEnabled(Number(device.organization_id))) return null;
  const access = await evaluateOrganizationAccess({ organizationId: Number(device.organization_id) });
  return access.allowed ? device : null;
}

export function terminalLocalDate(timestamp: number, timezone: string | null): string {
  const fields = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone || "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(timestamp);
  return ["year", "month", "day"].map((part) => fields.find((field) => field.type === part)?.value).join("-");
}

let gateway: ReturnType<Server["of"]> | undefined;

function deviceRoom(deviceId: number, terminalId: number | null): string {
  return `device:${deviceId}:${terminalId ?? "unassigned"}`;
}

export function attachTerminalRealtime(io: Server): void {
  gateway = io.of("/api/v3/biometric/terminals");
  gateway.use(async (socket, next) => {
    try {
      const device = await resolveTerminalDevice(socket.handshake.auth.token);
      if (!device) return next(new Error("Device authorization failed"));
      socket.data.device = device;
      next();
    } catch {
      next(new Error("Device authorization failed"));
    }
  });
  gateway.on("connection", (socket) => {
    const { id, terminal_id } = socket.data.device;
    void socket.join(deviceRoom(id, terminal_id));
  });
}

export function notifyTerminalMapping(device: { id: number; terminal_id: number | null }): void {
  gateway?.to(deviceRoom(device.id, device.terminal_id)).emit("assignment:changed");
}

export async function publishTerminalPunch(
  organizationId: number,
  terminalId: number,
  event: "punch:verified" | "punch:rejected",
  punch: unknown,
): Promise<void> {
  if (!gateway) return;
  const devices = await getDB()("service_terminal_devices")
    .where({ organization_id: organizationId, terminal_id: terminalId })
    .whereNull("revoked_at")
    .select("id");
  const rooms = devices.map(({ id }) => deviceRoom(id, terminalId));
  if (rooms.length) gateway.to(rooms).emit(event, punch);
}
