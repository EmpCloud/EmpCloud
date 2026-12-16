import express from "express";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UserRole } from "@empcloud/shared";

vi.mock("../api/middleware/auth.middleware.js", () => ({
  authenticate: (req: express.Request, _res: express.Response, next: express.NextFunction) => {
    req.user = { org_id: 10, role: req.get("x-test-role") ?? UserRole.ORG_ADMIN } as express.Request["user"];
    next();
  },
}));

vi.mock("../db/connection.js", () => ({ getDB: vi.fn() }));

import biometricRouter from "../api/routes/biometric-legacy.routes.js";
import { errorHandler } from "../api/middleware/error.middleware.js";
import { getDB } from "../db/connection.js";
import { terminalLocalDate } from "../services/service-terminal.service.js";

const app = express();
app.use(express.json());
app.use("/api/v3/biometric", biometricRouter);
app.use(errorHandler);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("biometric service terminals", () => {
  it("uses the biometric mount and rejects disabled organizations", async () => {
    vi.stubEnv("SERVICE_TERMINAL_ORG_IDS", "11");
    const response = await request(app).get("/api/v3/biometric/terminals/admin/configuration");
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
    expect(getDB).not.toHaveBeenCalled();
  });

  it("rejects non-admin registration even for an enabled organization", async () => {
    vi.stubEnv("SERVICE_TERMINAL_ORG_IDS", "10");
    const response = await request(app).post("/api/v3/biometric/terminals/admin/devices")
      .set("x-test-role", UserRole.EMPLOYEE).send({ role: "primary", name: "Front counter" });
    expect(response.status).toBe(403);
    expect(getDB).not.toHaveBeenCalled();
  });

  it("requires a device credential to read the enrollment roster", async () => {
    const response = await request(app).get("/api/v3/biometric/terminals/device/faces");
    expect(response.status).toBe(401);
    expect(getDB).not.toHaveBeenCalled();
  });

  it("restricts terminal rename and deletion to organization admins", async () => {
    vi.stubEnv("SERVICE_TERMINAL_ORG_IDS", "10");
    const route = "/api/v3/biometric/terminals/admin/terminals/42";
    const updated = await request(app).patch(route).set("x-test-role", UserRole.EMPLOYEE).send({ name: "Counter" });
    const removed = await request(app).delete(route).set("x-test-role", UserRole.EMPLOYEE);
    expect(updated.status).toBe(403);
    expect(removed.status).toBe(403);
    expect(getDB).not.toHaveBeenCalled();
  });

  it("leaves existing biometric routes under the same mount", async () => {
    const response = await request(app).get("/api/v3/biometric/qr-code");
    expect(response.status).toBe(200);
    expect(response.body.code).toBe(400);
  });

  it("resets the allowance on the organization's calendar day", () => {
    const instant = Date.parse("2026-12-16T19:00:00Z");
    expect(terminalLocalDate(instant, "Asia/Kolkata")).toBe("2026-12-17");
    expect(terminalLocalDate(instant, "America/New_York")).toBe("2026-12-16");
  });
});
