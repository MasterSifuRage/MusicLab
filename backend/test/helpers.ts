import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "../src/app.js";
import { useDatabase } from "../src/db/pool.js";
import { DEMO_PASSWORD, ensureDemoAccounts } from "../src/db/seed.js";

const here = dirname(fileURLToPath(import.meta.url));

export interface TestApp {
  /** `http://127.0.0.1:<port>` of a real listening Express server. */
  base: string;
  db: PGlite;
  close(): Promise<void>;
}

/** Boots the real Express app on a random port against a fresh in-memory Postgres (PGlite). */
export async function startTestApp(): Promise<TestApp> {
  const db = new PGlite();
  await db.exec(readFileSync(join(here, "../src/db/schema.sql"), "utf-8"));

  useDatabase({
    async query(text, params) {
      const result = await db.query(text, params as unknown[] | undefined);
      return { rows: result.rows as never[], rowCount: result.affectedRows ?? result.rows.length };
    },
    end: () => db.close(),
  });
  await ensureDemoAccounts();

  const server = createApp().listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;

  return {
    base: `http://127.0.0.1:${port}`,
    db,
    async close() {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await db.close();
    },
  };
}

export interface ApiResult<T = any> {
  status: number;
  body: T;
}

export function client(base: string) {
  async function call<T = any>(
    method: string,
    path: string,
    token?: string,
    body?: unknown
  ): Promise<ApiResult<T>> {
    const res = await fetch(base + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json().catch(() => ({}))) as T };
  }

  return {
    get: <T = any>(path: string, token?: string) => call<T>("GET", path, token),
    post: <T = any>(path: string, token?: string, body?: unknown) => call<T>("POST", path, token, body),
    patch: <T = any>(path: string, token?: string, body?: unknown) => call<T>("PATCH", path, token, body),
    put: <T = any>(path: string, token?: string, body?: unknown) => call<T>("PUT", path, token, body),
    del: <T = any>(path: string, token?: string) => call<T>("DELETE", path, token),

    async login(identifier: string, password = DEMO_PASSWORD) {
      const res = await call<{ token: string; user: any }>("POST", "/api/auth/login", undefined, {
        identifier,
        password,
      });
      return res;
    },

    /** Creates a Creator and returns `{ id, token }`. */
    async signup(name: string) {
      const res = await call<{ token: string; user: { id: string } }>("POST", "/api/auth/signup", undefined, {
        email: `${name}@test.dev`,
        username: name,
        password: "secret1234",
      });
      if (res.status !== 201) throw new Error(`signup ${name} failed: ${res.status} ${JSON.stringify(res.body)}`);
      return { id: res.body.user.id, token: res.body.token, email: `${name}@test.dev` };
    },
  };
}
