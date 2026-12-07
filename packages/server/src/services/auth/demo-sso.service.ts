import { getDB } from "../../db/connection.js";
import { hashToken, randomHex, verifyPassword } from "../../utils/crypto.js";
import { UnauthorizedError } from "../../utils/errors.js";
import { createAuthenticatedSession } from "./auth.service.js";

const DEMO_EMAIL = "ananya@technova.in";
const LIFETIME_MS = 60_000;

export async function issueDemoSso(email: string, password: string) {
  if (process.env.DEMO_SSO_ENABLED !== "true" || email.trim().toLowerCase() !== DEMO_EMAIL) {
    throw new UnauthorizedError("Invalid demo credentials");
  }
  const db = getDB();
  const user = await db("users").where({ email: DEMO_EMAIL }).first();
  if (!user || user.status !== 1 || !user.password || !(await verifyPassword(password, user.password))) {
    throw new UnauthorizedError("Invalid demo credentials");
  }
  if (user.date_of_exit) {
    const exitDate = new Date(user.date_of_exit);
    exitDate.setHours(23, 59, 59, 999);
    if (exitDate < new Date()) throw new UnauthorizedError("Invalid demo credentials");
  }
  const org = await db("organizations").where({ id: user.organization_id }).first();
  if (!org?.is_active) throw new UnauthorizedError("Invalid demo credentials");

  const code = randomHex(32);
  const expires = new Date(Date.now() + LIFETIME_MS);
  await db("demo_sso_handoffs").where("expires_at", "<", new Date()).delete();
  await db("demo_sso_handoffs").insert({
    code_hash: hashToken(code),
    user_id: user.id,
    password_hash: hashToken(user.password),
    expires_at: expires,
  });
  return { sso_key: code, expires_in: 60 };
}

export async function redeemDemoSso(code: string) {
  if (process.env.DEMO_SSO_ENABLED !== "true" || !/^[a-f0-9]{64}$/.test(code)) {
    throw new UnauthorizedError("Invalid or expired SSO key");
  }
  const db = getDB();
  const handoff = await db.transaction(async (trx) => {
    const row = await trx("demo_sso_handoffs").where({ code_hash: hashToken(code) }).forUpdate().first();
    if (!row) throw new UnauthorizedError("Invalid or expired SSO key");
    await trx("demo_sso_handoffs").where({ code_hash: hashToken(code) }).delete();
    return row;
  });
  if (new Date(handoff.expires_at).getTime() <= Date.now()) {
    throw new UnauthorizedError("Invalid or expired SSO key");
  }
  const user = await db("users").where({ id: handoff.user_id, email: DEMO_EMAIL }).first();
  if (!user?.password || hashToken(user.password) !== handoff.password_hash) {
    throw new UnauthorizedError("Invalid or expired SSO key");
  }
  return createAuthenticatedSession(user);
}
