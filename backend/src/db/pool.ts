import pg from "pg";
import { config } from "../config.js";

export interface QueryResultLike<T> {
  rows: T[];
  rowCount: number | null;
}

/** The only database surface the app uses; tests swap it for an in-memory Postgres (PGlite). */
export interface Db {
  query<T extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResultLike<T>>;
  end(): Promise<void>;
}

// `pg.Pool` connects lazily, so creating it eagerly is free until the first query.
const pgPool = new pg.Pool({ connectionString: config.databaseUrl });

let active: Db = {
  query: (text, params) => pgPool.query(text, params as unknown[] | undefined) as never,
  end: () => pgPool.end(),
};

/** Replaces the database used by every `query()` call (integration tests only). */
export function useDatabase(db: Db): void {
  active = db;
}

export const pool: Db = {
  query: (text, params) => active.query(text, params),
  end: () => active.end(),
};

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params?: unknown[]
) {
  return pool.query<T>(text, params);
}
