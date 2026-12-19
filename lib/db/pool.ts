import "server-only";

import { Pool } from "pg";

const globalForPool = globalThis as unknown as { goldPgPool: Pool | undefined };

export function getPool(): Pool {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }
  if (!globalForPool.goldPgPool) {
    globalForPool.goldPgPool = new Pool({
      connectionString: url,
      max: 10,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
    });
  }
  return globalForPool.goldPgPool;
}
