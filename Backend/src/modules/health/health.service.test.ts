import { afterEach, describe, expect, it, vi } from 'vitest';

import type { HealthRepository } from './health.repository.js';
import { createHealthService } from './health.service.js';

const NOW = new Date('2026-12-01T09:30:00.000Z');

function serviceWith(pingDatabase: HealthRepository['pingDatabase'], timeoutMs = 100) {
  return createHealthService({ repository: { pingDatabase }, timeoutMs, now: () => NOW });
}

describe('health service', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('reports ok when the database answers', async () => {
    const report = await serviceWith(() => Promise.resolve()).check();

    expect(report).toEqual({ status: 'ok', database: 'up', time: '2026-12-01T09:30:00.000Z' });
  });

  it('reports the database as down when the ping fails, without throwing', async () => {
    const report = await serviceWith(() => Promise.reject(new Error('ECONNREFUSED'))).check();

    expect(report).toMatchObject({ status: 'unavailable', database: 'down' });
  });

  it('reports the database as down when the ping exceeds the timeout', async () => {
    vi.useFakeTimers();
    const never = () => new Promise<void>(() => undefined);

    const pending = serviceWith(never, 2_000).check();
    await vi.advanceTimersByTimeAsync(2_000);

    expect(await pending).toMatchObject({ database: 'down' });
  });
});
