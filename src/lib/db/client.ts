import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";
import { getDatabaseConfig } from "./config";
import {
  DatabaseError,
  logSafeDatabaseError,
  mapPgError,
} from "./errors";

declare global {
  var __pennyPerTokenPgPool: Pool | undefined;
}

function shouldUseSsl(connectionString: string, isProduction: boolean): boolean {
  if (isProduction) return true;
  if (/localhost|127\.0\.0\.1/.test(connectionString)) return false;
  return true;
}

/**
 * Returns a lazily initialized, bounded pg.Pool that is safe across Next.js
 * development hot reloads and never connects during `next build`.
 */
export function getDbPool(): Pool {
  const config = getDatabaseConfig();
  if (!config.connectionString) {
    throw new DatabaseError(
      "DATABASE_NOT_CONFIGURED",
      "Database persistence is not configured on this server."
    );
  }

  if (globalThis.__pennyPerTokenPgPool) {
    return globalThis.__pennyPerTokenPgPool;
  }

  const useSsl = shouldUseSsl(config.connectionString, config.isProduction);
  const ssl = useSsl
    ? {
        rejectUnauthorized: true,
        ...(config.caCert ? { ca: config.caCert } : {}),
      }
    : undefined;

  const pool = new Pool({
    connectionString: config.connectionString,
    max: config.poolMax,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: config.connectTimeoutMs,
    statement_timeout: config.statementTimeoutMs,
    ssl,
  });

  pool.on("error", (err) => {
    logSafeDatabaseError("pool.idle", mapPgError(err));
  });

  globalThis.__pennyPerTokenPgPool = pool;
  return pool;
}

export async function dbQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  values?: unknown[]
): Promise<QueryResult<T>> {
  try {
    const pool = getDbPool();
    return await pool.query<T>(text, values);
  } catch (error) {
    const mapped = mapPgError(error);
    logSafeDatabaseError("dbQuery", mapped);
    throw mapped;
  }
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const pool = getDbPool();
  let client: PoolClient | undefined;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // Ignore rollback failure so the original error surfaces
      }
    }
    const mapped = mapPgError(error);
    logSafeDatabaseError("withTransaction", mapped);
    throw mapped;
  } finally {
    client?.release();
  }
}

export async function closeDbPool(): Promise<void> {
  const pool = globalThis.__pennyPerTokenPgPool;
  if (!pool) return;
  globalThis.__pennyPerTokenPgPool = undefined;
  await pool.end();
}
