import { Router } from "express";
import { z } from "zod";
import { query } from "../../db/pool.js";
import { requireAuth, type AuthRequest } from "../../middleware/auth.js";

const router = Router();

interface NotificationRow {
  id: string;
  type: string;
  data: Record<string, unknown>;
  link: string | null;
  read_at: Date | null;
  created_at: Date;
}

router.get("/", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const { rows } = await query<NotificationRow>(
      `SELECT id, type, data, link, read_at, created_at
       FROM notifications WHERE user_id = $1
       ORDER BY created_at DESC LIMIT 30`,
      [req.user!.sub]
    );
    const unread = await query<{ count: string }>(
      `SELECT COUNT(*) FROM notifications WHERE user_id = $1 AND read_at IS NULL`,
      [req.user!.sub]
    );
    res.json({
      notifications: rows.map((n) => ({
        id: n.id,
        type: n.type,
        data: n.data,
        link: n.link,
        read: n.read_at !== null,
        createdAt: n.created_at.toISOString(),
      })),
      unread: Number(unread.rows[0].count),
    });
  } catch (err) {
    next(err);
  }
});

/** Marks the given notifications read, or all of the user's if `ids` is omitted. */
router.post("/read", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const input = z.object({ ids: z.array(z.string()).max(100).optional() }).parse(req.body ?? {});
    if (input.ids) {
      await query(
        `UPDATE notifications SET read_at = NOW()
         WHERE user_id = $1 AND read_at IS NULL AND id = ANY($2::text[])`,
        [req.user!.sub, input.ids]
      );
    } else {
      await query(`UPDATE notifications SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL`, [
        req.user!.sub,
      ]);
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
