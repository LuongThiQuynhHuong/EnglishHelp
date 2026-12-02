import type { AppSettings } from '../../generated/prisma/client.js';
import type { PrismaClient } from '../../lib/prisma.js';

import type { UpdateSettingsInput } from './settings.schemas.js';

export type SettingsRecord = AppSettings;

/** The single settings row (id = 1). Backend/AI/Features/settings.md */
export interface SettingsRepository {
  get(): Promise<SettingsRecord>;
  update(input: UpdateSettingsInput): Promise<SettingsRecord>;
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

    update(input) {
      // Upsert for the same reason as `get`: never fail because the row went missing.
      return prisma.appSettings.upsert({
        where: { id: SETTINGS_ID },
        create: { id: SETTINGS_ID, ...input },
        update: input,
      });
    },
  };
}
