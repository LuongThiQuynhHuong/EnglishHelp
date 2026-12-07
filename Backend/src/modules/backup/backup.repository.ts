import { IMPORT_TRANSACTION_TIMEOUT_MS } from '../../config/constants.js';
import type { PrismaClient } from '../../lib/prisma.js';
import type { VocabularyRecord } from '../vocabulary/vocabulary.repository.js';

/** A vocabulary row exactly as it will be inserted by an import (ids and stats preserved). */
export interface ImportedVocabularyRow {
  id: string;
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

export interface BackupRepository {
  /** Every word, oldest first (`createdAt, id`), for export. */
  listForExport(): Promise<VocabularyRecord[]>;
  /** What duplicate detection needs to know about the stored words. */
  listIdentities(): Promise<{ id: string; word: string; vietnameseMeaning: string }[]>;
  /** Inserts all rows in ONE transaction: either every row is imported, or none. */
  insertMany(rows: readonly ImportedVocabularyRow[]): Promise<void>;
}

export function createBackupRepository(prisma: PrismaClient): BackupRepository {
  return {
    listForExport() {
      return prisma.vocabulary.findMany({ orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
    },

    listIdentities() {
      return prisma.vocabulary.findMany({
        select: { id: true, word: true, vietnameseMeaning: true },
      });
    },

    async insertMany(rows) {
      if (rows.length === 0) return;
      // Prisma may split a large createMany into several statements (PostgreSQL limits bind
      // parameters per statement); the transaction keeps the import all-or-nothing anyway.
      await prisma.$transaction(
        async (tx) => {
          await tx.vocabulary.createMany({ data: [...rows] });
        },
        { timeout: IMPORT_TRANSACTION_TIMEOUT_MS },
      );
    },
  };
}
