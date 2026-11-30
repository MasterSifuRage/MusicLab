import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  // Bad input is the client's mistake: 400 with a readable message, no stack trace in the logs.
  if (err instanceof ZodError) {
    const first = err.issues[0];
    const where = first?.path.join(".");
    res.status(400).json({
      error: first ? `Invalid request${where ? ` (${where})` : ""}: ${first.message}` : "Invalid request",
    });
    return;
  }
  console.error(err);
  const message = err instanceof Error ? err.message : "Internal server error";
  const status = message.includes("not found") ? 404 : message.includes("exists") ? 409 : 500;
  res.status(status).json({ error: message });
}
