import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../server/src/config.ts';

afterEach(() => vi.unstubAllEnvs());

describe('hosting on Railway', () => {
  it('finds the visitor address and the volume without being told', () => {
    vi.stubEnv('RAILWAY_ENVIRONMENT_ID', 'abc');
    vi.stubEnv('RAILWAY_VOLUME_MOUNT_PATH', '/data');
    const config = loadConfig();
    expect(config.clientIpHeader).toBe('x-real-ip');
    expect(config.reportsFile).toBe(path.resolve('/data/reports.jsonl'));
    expect(config.statsFile).toBe(path.resolve('/data/question-stats.json'));
  });

  it('does not trust that header anywhere else', () => {
    vi.stubEnv('RAILWAY_ENVIRONMENT_ID', '');
    expect(loadConfig().clientIpHeader).toBeNull();
  });
});
