import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";

function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && "code" in err && (err as { code?: unknown }).code === "23505";
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  // A unique email or username lost the race with another insert. Don't leak the constraint name.
  if (isUniqueViolation(err)) {
    res.status(409).json({ error: "An account with that email or username already exists." });
    return;
  }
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
