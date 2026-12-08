import type { AppSettings } from '../../generated/prisma/client.js';
import type { PrismaClient } from '../../lib/prisma.js';

import type { UpdateSettingsInput } from './settings.schemas.js';

export type SettingsRecord = AppSettings;

/** One settings row per user, created with defaults on first use. Backend/AI/Features/settings.md */
export interface SettingsRepository {
  get(userId: string): Promise<SettingsRecord>;
  update(userId: string, input: UpdateSettingsInput): Promise<SettingsRecord>;
}

export function createSettingsRepository(prisma: PrismaClient): SettingsRepository {
  return {
    async get(userId) {
      const existing = await prisma.appSettings.findUnique({ where: { userId } });
      if (existing !== null) return existing;
      // A new account has no row yet (the first account adopts the pre-existing one): create it
      // with the column defaults.
      return prisma.appSettings.upsert({ where: { userId }, create: { userId }, update: {} });
    },

    update(userId, input) {
      // Upsert for the same reason as `get`: the first change can be the first write.
      return prisma.appSettings.upsert({
        where: { userId },
        create: { userId, ...input },
        update: input,
      });
    },
  };
}
