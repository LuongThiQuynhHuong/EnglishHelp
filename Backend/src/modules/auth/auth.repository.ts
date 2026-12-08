import type { Session, User } from '../../generated/prisma/client.js';
import { REGISTRATION_ADVISORY_LOCK_ID } from '../../config/constants.js';
import type { PrismaClient } from '../../lib/prisma.js';
import { isUniqueViolationError } from '../../shared/errors/databaseErrors.js';

export type UserRecord = User;
export type SessionRecord = Session & { user: User };

export interface NewSession {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
}

export interface AuthRepository {
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserByGoogleSub(googleSub: string): Promise<UserRecord | null>;
  /** Attaches a Google identity to an existing account. Null when that identity is already taken. */
  linkGoogleSub(userId: string, googleSub: string): Promise<UserRecord | null>;
  /**
   * Creates the account. The very first account also adopts every row that has no owner yet
   * (data saved before accounts existed). Returns null when the email (or Google identity) is
   * already registered. A Google account has no password: `passwordHash` is null.
   */
  createUser(input: {
    email: string;
    passwordHash: string | null;
    googleSub?: string;
  }): Promise<{ user: UserRecord; adoptedLegacyData: boolean } | null>;
  createSession(input: NewSession): Promise<void>;
  findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null>;
  extendSession(id: string, change: { lastUsedAt: Date; expiresAt: Date }): Promise<void>;
  /** Deleting a session that is already gone is not an error (logout is idempotent). */
  deleteSessionByTokenHash(tokenHash: string): Promise<void>;
  deleteSessionById(id: string): Promise<void>;
}

export function createAuthRepository(prisma: PrismaClient): AuthRepository {
  return {
    findUserByEmail(email) {
      return prisma.user.findUnique({ where: { email } });
    },

    findUserByGoogleSub(googleSub) {
      return prisma.user.findUnique({ where: { googleSub } });
    },

    async linkGoogleSub(userId, googleSub) {
      try {
        return await prisma.user.update({ where: { id: userId }, data: { googleSub } });
      } catch (error) {
        if (isUniqueViolationError(error)) return null;
        throw error;
      }
    },

    async createUser({ email, passwordHash, googleSub }) {
      try {
        return await prisma.$transaction(async (tx) => {
          // Serialize registrations: otherwise two simultaneous first sign-ups could both see an
          // empty table, and the later one would try to adopt data the earlier one already took.
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(${REGISTRATION_ADVISORY_LOCK_ID})`;
          const isFirstUser = (await tx.user.count()) === 0;
          const user = await tx.user.create({ data: { email, passwordHash, googleSub } });

          if (isFirstUser) {
            await tx.$executeRaw`UPDATE vocabularies SET user_id = ${user.id}::uuid WHERE user_id IS NULL`;
            await tx.$executeRaw`UPDATE review_submissions SET user_id = ${user.id}::uuid WHERE user_id IS NULL`;
            await tx.$executeRaw`UPDATE app_settings SET user_id = ${user.id}::uuid WHERE user_id IS NULL`;
          }
          return { user, adoptedLegacyData: isFirstUser };
        });
      } catch (error) {
        if (isUniqueViolationError(error)) return null;
        throw error;
      }
    },

    async createSession(input) {
      await prisma.session.create({ data: input });
    },

    findSessionByTokenHash(tokenHash) {
      return prisma.session.findUnique({ where: { tokenHash }, include: { user: true } });
    },

    async extendSession(id, change) {
      await prisma.session.updateMany({ where: { id }, data: change });
    },

    async deleteSessionByTokenHash(tokenHash) {
      await prisma.session.deleteMany({ where: { tokenHash } });
    },

    async deleteSessionById(id) {
      await prisma.session.deleteMany({ where: { id } });
    },
  };
}
