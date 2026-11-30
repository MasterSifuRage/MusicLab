import { query } from "../db/pool.js";
import { uid } from "./id.js";

/**
 * In-app notification types. The message text is NOT stored: the client builds
 * it from `type` + `data` so it can be shown in the user's language.
 */
export type NotificationType = "warning" | "takedown" | "restore" | "suspended" | "invite";

export async function notify(
  userId: string,
  type: NotificationType,
  data: Record<string, unknown> = {},
  link?: string
): Promise<void> {
  await query(`INSERT INTO notifications (id, user_id, type, data, link) VALUES ($1, $2, $3, $4, $5)`, [
    uid("n_"),
    userId,
    type,
    JSON.stringify(data),
    link ?? null,
  ]);
}
