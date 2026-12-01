import { apiFetch, isApiMode } from "../lib/api";
import { getDB } from "../lib/db";
import { uid } from "../lib/id";
import { authService } from "./auth";
import type { AdminLog, AdminReport, ReportAction, Takedown, User } from "../types";

/** Username of the signed-in admin, used as the actor in offline audit logs. */
async function currentAdminName(): Promise<string> {
  const me = await authService.getCurrentUser();
  return me?.username ?? "Admin";
}

export const adminService = {
  async listUsers(): Promise<User[]> {
    if (isApiMode()) {
      const { users } = await apiFetch<{ users: User[] }>("/api/admin/users");
      return users;
    }
    const db = await getDB();
    const all = await db.getAll("users");
    return all.sort((a, b) => a.username.localeCompare(b.username));
  },

  async stats(): Promise<{ totalUsers: number; activeProjects: number; bannedAccounts: number }> {
    if (isApiMode()) {
      return apiFetch("/api/admin/stats");
    }
    const db = await getDB();
    const users = await db.getAll("users");
    const projects = await db.getAll("projects");
    return {
      totalUsers: users.length,
      activeProjects: projects.length,
      bannedAccounts: users.filter((u) => u.status === "Banned").length,
    };
  },

  async setUserStatus(id: string, status: "Active" | "Banned"): Promise<void> {
    if (isApiMode()) {
      await apiFetch(`/api/admin/users/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      return;
    }
    const db = await getDB();
    const user = await db.get("users", id);
    if (!user) return;
    user.status = status;
    await db.put("users", user);
    await this.addLog(
      `User '${user.username}' was ${status === "Banned" ? "banned" : "re-enabled"}`,
      await currentAdminName()
    );
  },

  async listReports(): Promise<AdminReport[]> {
    if (isApiMode()) {
      const { reports } = await apiFetch<{ reports: AdminReport[] }>("/api/admin/reports");
      return reports;
    }
    const db = await getDB();
    return db.getAll("reports");
  },

  /** Closes a report without doing anything to the reported user or project. */
  async dismissReport(id: string): Promise<void> {
    if (isApiMode()) {
      await apiFetch(`/api/admin/reports/${id}/dismiss`, { method: "POST" });
      return;
    }
    const db = await getDB();
    await db.delete("reports", id);
  },

  /**
   * API mode: the server really applies the action (takedown, warning notification,
   * ban, 7-day suspension) and logs it. Offline there is no server-side moderation,
   * so only the log entry is kept (`offlineLabel`) and the report is closed.
   */
  async applyReportAction(report: AdminReport, action: ReportAction, offlineLabel: string): Promise<void> {
    if (isApiMode()) {
      await apiFetch(`/api/admin/reports/${report.id}/action`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      return;
    }
    const db = await getDB();
    await db.delete("reports", report.id);
    await this.addLog(`${offlineLabel} for report against @${report.user}`);
  },

  async listTakedowns(): Promise<Takedown[]> {
    if (!isApiMode()) return [];
    const { takedowns } = await apiFetch<{ takedowns: Takedown[] }>("/api/admin/takedowns");
    return takedowns;
  },

  async restoreProject(projectId: string): Promise<void> {
    await apiFetch(`/api/admin/projects/${projectId}/restore`, { method: "POST" });
  },

  async liftSuspension(userId: string): Promise<void> {
    await apiFetch(`/api/admin/users/${userId}/lift-suspension`, { method: "POST" });
  },

  async listLogs(): Promise<AdminLog[]> {
    if (isApiMode()) {
      const { logs } = await apiFetch<{ logs: AdminLog[] }>("/api/admin/logs");
      return logs;
    }
    const db = await getDB();
    const all = await db.getAll("logs");
    // Newest first. Seeded entries have no timestamp, so they sink below dated ones.
    return all.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  },

  /**
   * Offline only. In API mode the server writes audit logs itself (with the real
   * admin username taken from the JWT), so there is nothing to do here.
   */
  async addLog(action: string, admin?: string): Promise<void> {
    if (isApiMode()) return;
    const db = await getDB();
    const now = new Date();
    const log: AdminLog = {
      id: uid("log_"),
      action,
      admin: admin ?? (await currentAdminName()),
      time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      createdAt: now.toISOString(),
    };
    await db.put("logs", log);
  },
};
