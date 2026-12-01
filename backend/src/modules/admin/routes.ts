import { Router } from "express";
import { z } from "zod";
import { query } from "../../db/pool.js";
import { uid } from "../../lib/id.js";
import { notify } from "../../lib/notify.js";
import { param } from "../../lib/params.js";
import { toPublicUser } from "../../lib/user.js";
import { requireAuth, requireAdmin, type AuthRequest } from "../../middleware/auth.js";
import { disconnectUser } from "../collab/wsHub.js";
import type { ProjectRow, UserRow } from "../../types.js";

const router = Router();

/** Fixed length of the "Suspend account" action. */
const SUSPEND_DAYS = 7;

router.use(requireAuth, requireAdmin);

/** Username of the admin performing the action (JWT only carries the id). */
async function adminName(req: AuthRequest): Promise<string> {
  const { rows } = await query<{ username: string }>(`SELECT username FROM users WHERE id = $1`, [
    req.user!.sub,
  ]);
  return rows[0]?.username ?? "Admin";
}

async function writeLog(req: AuthRequest, action: string) {
  await query(`INSERT INTO admin_logs (id, action, admin) VALUES ($1, $2, $3)`, [
    uid("log_"),
    action,
    await adminName(req),
  ]);
}

router.get("/stats", async (_req, res, next) => {
  try {
    const users = await query<UserRow>(`SELECT status FROM users`);
    const projects = await query(`SELECT COUNT(*)::int AS count FROM projects`);
    res.json({
      totalUsers: users.rows.length,
      activeProjects: projects.rows[0].count,
      bannedAccounts: users.rows.filter((u) => u.status === "Banned").length,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/users", async (_req, res, next) => {
  try {
    const { rows } = await query<UserRow>(`SELECT * FROM users ORDER BY username`);
    res.json({ users: rows.map(toPublicUser) });
  } catch (err) {
    next(err);
  }
});

router.patch("/users/:id/status", async (req: AuthRequest, res, next) => {
  try {
    const id = param(req.params.id);
    const status = req.body.status === "Banned" ? "Banned" : "Active";
    const { rows } = await query<UserRow>(`SELECT * FROM users WHERE id = $1`, [id]);
    if (!rows[0]) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    if (rows[0].role === "admin") {
      res.status(403).json({ error: "Cannot modify admin accounts" });
      return;
    }
    // Re-enabling also ends any suspension, so "Enable" always gives a usable account.
    await query(
      `UPDATE users SET status = $1::text, suspended_until = CASE WHEN $1::text = 'Active' THEN NULL ELSE suspended_until END
       WHERE id = $2`,
      [status, id]
    );
    if (status === "Banned") disconnectUser(id);
    await writeLog(req, `User '${rows[0].username}' was ${status === "Banned" ? "banned" : "re-enabled"}`);
    const updated = await query<UserRow>(`SELECT * FROM users WHERE id = $1`, [id]);
    res.json({ user: toPublicUser(updated.rows[0]) });
  } catch (err) {
    next(err);
  }
});

router.post("/users/:id/lift-suspension", async (req: AuthRequest, res, next) => {
  try {
    const { rows } = await query<{ username: string }>(
      `UPDATE users SET suspended_until = NULL
       WHERE id = $1 AND suspended_until IS NOT NULL RETURNING username`,
      [param(req.params.id)]
    );
    if (!rows[0]) {
      res.status(404).json({ error: "This user is not suspended" });
      return;
    }
    await writeLog(req, `Lifted suspension of @${rows[0].username}`);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

interface ReportRow {
  id: string;
  category: "content" | "account";
  type: string;
  track: string | null;
  reported_user: string;
  reported_user_id: string | null;
  project_id: string | null;
}

/** Only open reports are listed; resolved ones stay in the table as history. */
router.get("/reports", async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT r.id, r.category, r.type, r.track, r.reason, r.reported_user AS "user",
              r.reported_user_id AS "userId", r.project_id AS "projectId",
              u.username AS reporter, TO_CHAR(r.created_at, 'FMMon DD') AS date
       FROM admin_reports r LEFT JOIN users u ON u.id = r.reporter_id
       WHERE r.status = 'open' ORDER BY r.created_at DESC`
    );
    res.json({ reports: rows });
  } catch (err) {
    next(err);
  }
});

router.post("/reports/:id/dismiss", async (req: AuthRequest, res, next) => {
  try {
    const name = await adminName(req);
    const { rows } = await query<{ reported_user: string }>(
      `UPDATE admin_reports
       SET status = 'dismissed', resolved_by = $2, resolved_at = NOW()
       WHERE id = $1 AND status = 'open' RETURNING reported_user`,
      [param(req.params.id), name]
    );
    if (!rows[0]) {
      res.status(404).json({ error: "Report not found" });
      return;
    }
    await writeLog(req, `Dismissed report against @${rows[0].reported_user}`);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

const ACTIONS_BY_CATEGORY = {
  content: ["remove_content", "warn"],
  account: ["ban", "suspend"],
} as const;

/**
 * Take action on an open report. Each action really changes something:
 *  - remove_content: non-destructive takedown (project forced Private, Publish blocked)
 *  - warn:           notification to the reported user
 *  - ban:            account banned, live sockets dropped
 *  - suspend:        account locked for SUSPEND_DAYS days
 * The report is then marked `actioned` (not deleted).
 */
router.post("/reports/:id/action", async (req: AuthRequest, res, next) => {
  try {
    const { action } = z
      .object({ action: z.enum(["remove_content", "warn", "ban", "suspend"]) })
      .parse(req.body);

    const { rows } = await query<ReportRow>(
      `SELECT * FROM admin_reports WHERE id = $1 AND status = 'open'`,
      [param(req.params.id)]
    );
    const report = rows[0];
    if (!report) {
      res.status(404).json({ error: "Report not found" });
      return;
    }
    if (!(ACTIONS_BY_CATEGORY[report.category] as readonly string[]).includes(action)) {
      res.status(400).json({ error: `Action '${action}' does not apply to ${report.category} reports` });
      return;
    }
    if (!report.reported_user_id) {
      res.status(409).json({ error: "This report is not linked to a user, so no action can be applied. Dismiss it." });
      return;
    }

    const { rows: targets } = await query<UserRow>(`SELECT * FROM users WHERE id = $1`, [
      report.reported_user_id,
    ]);
    const target = targets[0];
    if (!target) {
      res.status(409).json({ error: "The reported user no longer exists. Dismiss this report." });
      return;
    }
    if (target.role === "admin") {
      res.status(403).json({ error: "Cannot take action against admin accounts" });
      return;
    }

    let logText: string;
    switch (action) {
      case "remove_content": {
        if (!report.project_id) {
          res.status(409).json({ error: "This report is not linked to a project. Dismiss it." });
          return;
        }
        const { rows: projects } = await query<ProjectRow>(`SELECT * FROM projects WHERE id = $1`, [
          report.project_id,
        ]);
        const project = projects[0];
        if (!project) {
          res.status(409).json({ error: "The reported project no longer exists. Dismiss this report." });
          return;
        }
        await query(
          `UPDATE projects
           SET status = 'Private', takedown_at = NOW(), takedown_reason = $2, updated_at = NOW()
           WHERE id = $1`,
          [project.id, report.type]
        );
        await notify(project.owner_id, "takedown", { project: project.name, reason: report.type }, "/dashboard?tab=projects");
        logText = `Took down project '${project.name}' (owner @${target.username}) — ${report.type}`;
        break;
      }
      case "warn":
        await notify(target.id, "warning", { reason: report.type, project: report.track });
        logText = `Issued warning to @${target.username} — ${report.type}`;
        break;
      case "ban":
        await query(`UPDATE users SET status = 'Banned', suspended_until = NULL WHERE id = $1`, [target.id]);
        disconnectUser(target.id);
        logText = `Banned @${target.username} — ${report.type}`;
        break;
      case "suspend": {
        const until = new Date(Date.now() + SUSPEND_DAYS * 24 * 60 * 60 * 1000);
        await query(`UPDATE users SET suspended_until = $2 WHERE id = $1`, [target.id, until]);
        await notify(target.id, "suspended", { until: until.toISOString(), reason: report.type });
        disconnectUser(target.id);
        logText = `Suspended @${target.username} for ${SUSPEND_DAYS} days — ${report.type}`;
        break;
      }
    }

    await query(
      `UPDATE admin_reports
       SET status = 'actioned', action = $2, resolved_by = $3, resolved_at = NOW()
       WHERE id = $1`,
      [report.id, action, await adminName(req)]
    );
    await writeLog(req, logText);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Takedowns
// ---------------------------------------------------------------------------

router.get("/takedowns", async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT p.id, p.name, p.takedown_reason AS reason, u.username AS owner,
              TO_CHAR(p.takedown_at, 'FMMon DD') AS date
       FROM projects p JOIN users u ON u.id = p.owner_id
       WHERE p.takedown_at IS NOT NULL ORDER BY p.takedown_at DESC`
    );
    res.json({ takedowns: rows });
  } catch (err) {
    next(err);
  }
});

/** Ends a takedown. The project stays Private; the owner decides whether to publish again. */
router.post("/projects/:id/restore", async (req: AuthRequest, res, next) => {
  try {
    const { rows } = await query<{ name: string; owner_id: string }>(
      `UPDATE projects SET takedown_at = NULL, takedown_reason = NULL, updated_at = NOW()
       WHERE id = $1 AND takedown_at IS NOT NULL RETURNING name, owner_id`,
      [param(req.params.id)]
    );
    if (!rows[0]) {
      res.status(404).json({ error: "This project is not taken down" });
      return;
    }
    await notify(rows[0].owner_id, "restore", { project: rows[0].name }, "/dashboard?tab=projects");
    await writeLog(req, `Restored project '${rows[0].name}'`);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get("/logs", async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, action, admin, TO_CHAR(created_at, 'HH12:MI AM') AS time,
              created_at AS "createdAt"
       FROM admin_logs ORDER BY created_at DESC LIMIT 100`
    );
    res.json({ logs: rows });
  } catch (err) {
    next(err);
  }
});

export default router;
