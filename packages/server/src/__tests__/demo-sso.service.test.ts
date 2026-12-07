import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: { id: 12, email: "ananya@technova.in", status: 1, password: "stored-hash" } as any,
  rows: new Map<string, any>(),
}));
vi.mock("../db/connection.js", () => ({
  getDB: () => {
    const db: any = (table: string) => {
      let filters: any = {};
      const query: any = {
        where(value: any) { if (typeof value === "object") filters = value; return query; },
        forUpdate() { return query; },
        async first() {
          if (table === "organizations") return { is_active: true };
          if (table === "users") {
            return state.user && Object.entries(filters).every(([k, v]) => state.user[k] === v) ? state.user : undefined;
          }
          return state.rows.get(filters.code_hash);
        },
        async delete() {
          if (filters.code_hash) state.rows.delete(filters.code_hash);
          return 1;
        },
        async insert(row: any) { state.rows.set(row.code_hash, row); },
      };
      return query;
    };
    db.transaction = (fn: any) => fn(db);
    return db;
  },
}));
vi.mock("../utils/crypto.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../utils/crypto.js")>();
  return { ...actual, verifyPassword: vi.fn(async (password: string) => password === "correct") };
});
vi.mock("../services/auth/auth.service.js", () => ({
  createAuthenticatedSession: vi.fn(async (user: any) => { if (user.status !== 1) throw new Error("Account is deactivated"); return { user }; }),
}));
import { issueDemoSso, redeemDemoSso } from "../services/auth/demo-sso.service.js";
import { hashToken } from "../utils/crypto.js";

describe("demo SSO handoff", () => {
  beforeEach(() => {
    process.env.DEMO_SSO_ENABLED = "true";
    state.rows.clear();
    state.user = { id: 12, email: "ananya@technova.in", status: 1, password: "stored-hash" };
  });
  afterEach(() => { delete process.env.DEMO_SSO_ENABLED; });

  it("issues a hashed single-use key and rejects replay", async () => {
    const result = await issueDemoSso("ananya@technova.in", "correct");
    expect(result.expires_in).toBe(60);
    expect(state.rows.has(result.sso_key)).toBe(false);
    expect(state.rows.has(hashToken(result.sso_key))).toBe(true);
    expect((await redeemDemoSso(result.sso_key)).user.id).toBe(12);
    await expect(redeemDemoSso(result.sso_key)).rejects.toThrow("Invalid or expired");
  });

  it("rejects another account, invalid password and disabled integration", async () => {
    await expect(issueDemoSso("someone@example.com", "correct")).rejects.toThrow("Invalid demo credentials");
    await expect(issueDemoSso("ananya@technova.in", "wrong")).rejects.toThrow("Invalid demo credentials");
    process.env.DEMO_SSO_ENABLED = "false";
    await expect(issueDemoSso("ananya@technova.in", "correct")).rejects.toThrow("Invalid demo credentials");
  });

  it("rejects expired keys, changed passwords and deactivated accounts", async () => {
    const expired = await issueDemoSso("ananya@technova.in", "correct");
    state.rows.get(hashToken(expired.sso_key)).expires_at = new Date(Date.now() - 1000);
    await expect(redeemDemoSso(expired.sso_key)).rejects.toThrow("Invalid or expired");
    const changed = await issueDemoSso("ananya@technova.in", "correct");
    state.user.password = "new-hash";
    await expect(redeemDemoSso(changed.sso_key)).rejects.toThrow("Invalid or expired");
    const disabled = await issueDemoSso("ananya@technova.in", "correct");
    state.user.status = 0;
    await expect(redeemDemoSso(disabled.sso_key)).rejects.toThrow("Account is deactivated");
    await expect(redeemDemoSso(disabled.sso_key)).rejects.toThrow("Invalid or expired");
  });
});
