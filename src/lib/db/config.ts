export interface DatabaseConfig {
  connectionString: string | null;
  caCert: string | null;
  poolMax: number;
  connectTimeoutMs: number;
  statementTimeoutMs: number;
  isProduction: boolean;
}

function parsePositiveInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    return fallback;
  }
  return parsed;
}

export function getDatabaseConfig(): DatabaseConfig {
  const connectionString = process.env.DATABASE_URL?.trim() || null;
  const rawCa = process.env.DATABASE_CA_CERT?.trim() || null;
  // Support escaped newlines when CA certificate is pasted into a single-line env var
  const caCert = rawCa ? rawCa.replace(/\\n/g, "\n") : null;

  return {
    connectionString,
    caCert,
    // Keep pool intentionally small for Supabase Free plan Session pooler
    poolMax: parsePositiveInt(process.env.DATABASE_POOL_MAX, 5, 1, 10),
    connectTimeoutMs: parsePositiveInt(
      process.env.DATABASE_CONNECT_TIMEOUT_MS,
      8_000,
      1_000,
      30_000
    ),
    statementTimeoutMs: parsePositiveInt(
      process.env.DATABASE_STATEMENT_TIMEOUT_MS,
      10_000,
      1_000,
      60_000
    ),
    isProduction: process.env.NODE_ENV === "production",
  };
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}
