import type { HealthRepository } from './health.repository.js';

export interface HealthReport {
  status: 'ok' | 'unavailable';
  database: 'up' | 'down';
  /** Server time (ISO-8601 UTC); handy for spotting clock or timezone problems. */
  time: string;
}

export interface HealthService {
  check(): Promise<HealthReport>;
}

interface HealthServiceDeps {
  repository: HealthRepository;
  timeoutMs: number;
  now?: () => Date;
}

/**
 * Health check used by GET /api/v1/health and by the startup log.
 * A database that does not answer within `timeoutMs` counts as down, so the endpoint always
 * responds quickly; it never throws.
 */
export function createHealthService({
  repository,
  timeoutMs,
  now = () => new Date(),
}: HealthServiceDeps): HealthService {
  return {
    async check() {
      const databaseUp = await resolvesWithin(repository.pingDatabase(), timeoutMs);
      return {
        status: databaseUp ? 'ok' : 'unavailable',
        database: databaseUp ? 'up' : 'down',
        time: now().toISOString(),
      };
    },
  };
}

/** true if the promise resolves before the timeout; false if it rejects or is too slow. */
async function resolvesWithin(promise: Promise<unknown>, timeoutMs: number): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => {
      resolve(false);
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise.then(() => true).catch(() => false), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
