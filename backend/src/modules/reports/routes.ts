import { Router } from "express";
import { z } from "zod";
import { query } from "../../db/pool.js";
import { uid } from "../../lib/id.js";
import { requireAuth, type AuthRequest } from "../../middleware/auth.js";
import { getAccessibleProject } from "../../lib/projectAccess.js";

const router = Router();

export const REPORT_TYPES = [
  "Copyright Infringement",
  "Inappropriate Content",
  "Spam",
  "Harassment",
  "Impersonation",
  "Other",
] as const;

const reportSchema = z.discriminatedUnion("category", [
  z.object({
    category: z.literal("content"),
    projectId: z.string().min(1),
    type: z.enum(REPORT_TYPES),
    reason: z.string().trim().max(500).optional(),
  }),
  z.object({
    category: z.literal("account"),
    /** The project in which the reporter met the reported user (proves they collaborate). */
    projectId: z.string().min(1),
    reportedUserId: z.string().min(1),
    type: z.enum(REPORT_TYPES),
    reason: z.string().trim().max(500).optional(),
  }),
]);

/**
 * POST /api/reports — a signed-in user reports a project or a collaborator.
 * Both entry points live inside a project, so the reporter must already have
 * access to it; that keeps random users from filing reports about strangers.
 */
router.post("/", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const input = reportSchema.parse(req.body);
    const reporterId = req.user!.sub;

    const access = await getAccessibleProject(reporterId, input.projectId);
    if (!access) {
      res.status(404).json({ error: "Project not found" });
      return;
    }
    const project = access.project;

    let reportedUserId: string;
    if (input.category === "content") {
      if (project.owner_id === reporterId) {
        res.status(400).json({ error: "You can't report your own project." });
        return;
      }
      reportedUserId = project.owner_id;
    } else {
      reportedUserId = input.reportedUserId;
      if (reportedUserId === reporterId) {
        res.status(400).json({ error: "You can't report yourself." });
        return;
      }
      const onProject = await query(
        `SELECT 1 FROM projects WHERE id = $1 AND owner_id = $2
         UNION SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2`,
        [project.id, reportedUserId]
      );
      if (!onProject.rows[0]) {
        res.status(400).json({ error: "That user is not a collaborator on this project." });
        return;
      }
    }

    const { rows: targets } = await query<{ username: string; role: string }>(
      `SELECT username, role FROM users WHERE id = $1`,
      [reportedUserId]
    );
    const target = targets[0];
    if (!target) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    if (target.role === "admin") {
      res.status(400).json({ error: "Administrators can't be reported." });
      return;
    }

    // One open report per reporter and target.
    const duplicate = await query(
      `SELECT 1 FROM admin_reports
       WHERE reporter_id = $1 AND status = 'open' AND category = $2
         AND reported_user_id = $3 AND ($2 = 'account' OR project_id = $4)`,
      [reporterId, input.category, reportedUserId, project.id]
    );
    if (duplicate.rows[0]) {
      res.status(409).json({ error: "You have already reported this and it is still under review." });
      return;
    }

    const id = uid("r_");
    await query(
      `INSERT INTO admin_reports
         (id, category, type, track, reason, reported_user, reporter_id, reported_user_id, project_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        id,
        input.category,
        input.type,
        input.category === "content" ? project.name : null,
        input.reason || null,
        target.username,
        reporterId,
        reportedUserId,
        project.id,
      ]
    );
    res.status(201).json({ report: { id } });
  } catch (err) {
    next(err);
  }
});

export default router;
