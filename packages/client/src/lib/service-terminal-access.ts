import type { AuthUser } from "./auth-store";

export const terminalAdminApi = { baseURL: "/api/v3/biometric/terminals/admin" };

const admins = (import.meta.env.VITE_SERVICE_TERMINAL_ADMINS ?? "")
  .split(",").map((email: string) => email.trim().toLowerCase()).filter(Boolean);

export function canSeeServiceTerminals(user: AuthUser | null): boolean {
  return !!user && user.role === "org_admin" && admins.includes(user.email.toLowerCase());
}
