import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { query } from "../db/pool.js";
import { getAccountBlock } from "../lib/accountStatus.js";
import type { JwtPayload, UserRow } from "../types.js";

export interface AuthRequest extends Request {
  user?: JwtPayload;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: "7d" });
}

/**
 * Verifies the JWT, then re-reads the user from the database on every request:
 * a ban or suspension takes effect immediately and a deleted user's token stops
 * working. The role also comes from the DB, not from the (7-day-old) token.
 */
export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  let payload: JwtPayload;
  try {
    payload = jwt.verify(header.slice(7), config.jwtSecret) as JwtPayload;
  } catch {
    res.status(401).json({ error: "Invalid token" });
    return;
  }

  try {
    const { rows } = await query<Pick<UserRow, "role" | "status" | "suspended_until">>(
      `SELECT role, status, suspended_until FROM users WHERE id = $1`,
      [payload.sub]
    );
    const row = rows[0];
    if (!row) {
      res.status(401).json({ error: "Invalid token" });
      return;
    }
    const block = getAccountBlock(row);
    if (block) {
      res.status(403).json(block);
      return;
    }
    req.user = { sub: payload.sub, role: row.role };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (req.user?.role !== "admin") {
    res.status(403).json({ error: "Admin only" });
    return;
  }
  next();
}
