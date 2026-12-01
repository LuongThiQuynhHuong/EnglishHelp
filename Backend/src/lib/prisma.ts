import { PrismaPg } from '@prisma/adapter-pg';

import { DB_CONNECT_TIMEOUT_MS } from '../config/constants.js';
import { PrismaClient } from '../generated/prisma/client.js';

export type { PrismaClient };

/**
 * Creates a Prisma client over the `pg` driver adapter (required by Prisma 7).
 *
 * A factory instead of a module-level singleton: the composition root (`server.ts`) creates
 * exactly one client for the process, while integration tests create clients for the test
 * database or for a deliberately unreachable one. Only repositories use the client.
 */
export function createPrismaClient(databaseUrl: string): PrismaClient {
  const adapter = new PrismaPg({
    connectionString: databaseUrl,
    // Without a timeout a request would hang while PostgreSQL is unreachable; failing fast
    // lets /health and the WebApp show "database unavailable" with Retry.
    connectionTimeoutMillis: DB_CONNECT_TIMEOUT_MS,
  });
  return new PrismaClient({ adapter });
}
