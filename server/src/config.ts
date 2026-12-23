import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Same depth from src/config.ts and dist/index.js. */
export const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export interface Config {
  production: boolean;
  port: number;
  trustProxyHops: number;
  clientIpHeader: string | null;
  maxConnections: number;
  allowIndexing: boolean;
  allowCountryOverride: boolean;
  sameCountryWaitMs: number;
  rematchWaitMs: number;
  reconnectGraceMs: number;
  sessionTtlMs: number;
  messageHistoryLimit: number;
  reportWindowMs: number;
  reportsFile: string;
  statsFile: string;
  quietAfterMs: number;
}

function int(name: string, fallback: number, min = 0): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min) {
    throw new Error(`${name} must be a whole number of at least ${min}, got "${raw}"`);
  }
  return value;
}

export function loadConfig(): Config {
  const envFile = path.join(PROJECT_ROOT, '.env');
  if (existsSync(envFile)) process.loadEnvFile(envFile);

  // The flag lets `npm start` mean production on every OS without a cross-env dependency.
  const production =
    process.env.NODE_ENV === 'production' || process.argv.includes('--production');

  // Railway says who the visitor is in a header of its own, and where the attached volume is.
  const onRailway = Boolean(process.env.RAILWAY_ENVIRONMENT_ID);
  const dataDir = process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(PROJECT_ROOT, 'data');

  return {
    production,
    port: int('PORT', 3001),
    trustProxyHops: int('TRUST_PROXY_HOPS', 0),
    clientIpHeader: 
      process.env.CLIENT_IP_HEADER?.trim().toLowerCase() || (onRailway ? 'x-real-ip' : null),
    maxConnections: int('MAX_CONNECTIONS', 2_000, 1),
    allowIndexing: process.env.ALLOW_INDEXING === 'true',
    allowCountryOverride: !production && process.env.ALLOW_COUNTRY_OVERRIDE !== 'false',
    sameCountryWaitMs: int('SAME_COUNTRY_WAIT_MS', 3_000),
    rematchWaitMs: int('REMATCH_WAIT_MS', 5_000),
    reconnectGraceMs: int('RECONNECT_GRACE_MS', 30_000),
    sessionTtlMs: int('SESSION_TTL_MS', 600_000),
    messageHistoryLimit: int('MESSAGE_HISTORY_LIMIT', 200, 1),
    reportWindowMs: int('REPORT_WINDOW_MS', 120_000),
    reportsFile: path.resolve(PROJECT_ROOT, process.env.REPORTS_FILE || path.join(dataDir, 'reports.jsonl')),
    statsFile: path.resolve(PROJECT_ROOT, process.env.STATS_FILE || path.join(dataDir, 'question-stats.json')),
    quietAfterMs: int('QUIET_AFTER_MS', 60_000, 1),
  };
}
