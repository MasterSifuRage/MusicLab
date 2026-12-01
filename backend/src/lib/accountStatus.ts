import type { UserRow } from "../types.js";

export interface AccountBlock {
  code: "banned" | "suspended";
  error: string;
  /** ISO time the suspension ends (only for `suspended`). */
  until?: string;
}

/**
 * Returns why an account may not use the app right now, or null if it is fine.
 * Used by login, `requireAuth` and the WebSocket handshake so a banned or
 * suspended user is cut off immediately, even with a still-valid JWT.
 */
export function getAccountBlock(
  row: Pick<UserRow, "status" | "suspended_until">,
  now: Date = new Date()
): AccountBlock | null {
  if (row.status === "Banned") {
    return { code: "banned", error: "This account has been banned." };
  }
  if (row.suspended_until && row.suspended_until > now) {
    return {
      code: "suspended",
      error: `This account is suspended until ${row.suspended_until.toISOString().slice(0, 10)}.`,
      until: row.suspended_until.toISOString(),
    };
  }
  return null;
}
