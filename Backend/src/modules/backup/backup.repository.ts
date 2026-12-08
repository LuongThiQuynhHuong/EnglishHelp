import { IMPORT_TRANSACTION_TIMEOUT_MS } from '../../config/constants.js';
import type { PrismaClient } from '../../lib/prisma.js';
import type { VocabularyRecord } from '../vocabulary/vocabulary.repository.js';

/**
 * A vocabulary row exactly as it will be inserted by an import (stats preserved). `id` is the id
 * from the file, or null to let the database generate one (the file's id belongs to another
 * account, and ids are globally unique).
 */
export interface ImportedVocabularyRow {
  id: string | null;
  word: string;
  vietnameseMeaning: string;
  englishMeaning: string;
  wordClass: string | null;
  ipa: string | null;
  imageKey: string | null;
  createdAt: Date;
  updatedAt: Date;
  reviewCount: number;
  correctCount: number;
  incorrectCount: number;
  lastReviewedAt: Date | null;
}

/** Every method acts on one user's words only. */
export interface BackupRepository {
  /** Every word of the user, oldest first (`createdAt, id`), for export. */
  listForExport(userId: string): Promise<VocabularyRecord[]>;
  /** What duplicate detection needs to know about the user's stored words. */
  listIdentities(
    userId: string,
  ): Promise<{ id: string; word: string; vietnameseMeaning: string }[]>;
  /** Which of these ids are already used by ANY account (ids are globally unique). */
  findUsedIds(ids: readonly string[]): Promise<Set<string>>;
  /** Inserts all rows for the user in ONE transaction: either every row is imported, or none. */
  insertMany(userId: string, rows: readonly ImportedVocabularyRow[]): Promise<void>;
}

export function createBackupRepository(prisma: PrismaClient): BackupRepository {
  return {
    listForExport(userId) {
      return prisma.vocabulary.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });
    },

    listIdentities(userId) {
      return prisma.vocabulary.findMany({
        where: { userId },
        select: { id: true, word: true, vietnameseMeaning: true },
      });
    },

    async findUsedIds(ids) {
      if (ids.length === 0) return new Set();
      const rows = await prisma.vocabulary.findMany({
        where: { id: { in: [...ids] } },
        select: { id: true },
      });
      return new Set(rows.map((row) => row.id));
    },

    async insertMany(userId, rows) {
      if (rows.length === 0) return;
      // Prisma may split a large createMany into several statements (PostgreSQL limits bind
      // parameters per statement); the transaction keeps the import all-or-nothing anyway.
      await prisma.$transaction(
        async (tx) => {
          await tx.vocabulary.createMany({
            data: rows.map(({ id, ...row }) => ({ ...row, userId, ...(id !== null && { id }) })),
          });
        },
        { timeout: IMPORT_TRANSACTION_TIMEOUT_MS },
      );
    },
  };
}
