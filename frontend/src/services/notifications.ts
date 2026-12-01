import { apiFetch, isApiMode } from "../lib/api";
import type { AppNotification } from "../types";

export const notificationService = {
  /** Real notifications exist only with the server; offline the bell shows labelled sample data. */
  isAvailable(): boolean {
    return isApiMode();
  },

  async list(): Promise<{ notifications: AppNotification[]; unread: number }> {
    return apiFetch("/api/notifications");
  },

  /** Marks the given notifications as read, or all of them when `ids` is omitted. */
  async markRead(ids?: string[]): Promise<void> {
    await apiFetch("/api/notifications/read", {
      method: "POST",
      body: JSON.stringify(ids ? { ids } : {}),
    });
  },
};
