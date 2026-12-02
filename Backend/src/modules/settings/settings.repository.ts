import type { AppSettings } from '../../generated/prisma/client.js';
import type { PrismaClient } from '../../lib/prisma.js';

export type SettingsRecord = AppSettings;

/**
 * The single settings row (id = 1). Phase 6 needs only `get` (the review group size); Phase 8
 * adds updates and the /settings endpoints (Backend/AI/Features/settings.md).
 */
export interface SettingsRepository {
  get(): Promise<SettingsRecord>;
}

const SETTINGS_ID = 1;

export function createSettingsRepository(prisma: PrismaClient): SettingsRepository {
  return {
    async get() {
      const existing = await prisma.appSettings.findUnique({ where: { id: SETTINGS_ID } });
      if (existing !== null) return existing;
      // The init migration inserts the row; recreate it with defaults if it was deleted by hand.
      return prisma.appSettings.upsert({
        where: { id: SETTINGS_ID },
        create: { id: SETTINGS_ID },
        update: {},
      });
    },
  };
}
