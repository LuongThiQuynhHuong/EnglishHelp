import type { Prisma, Vocabulary } from '../../generated/prisma/client.js';
import type { PrismaClient } from '../../lib/prisma.js';
import { escapeLikePattern } from '../../shared/db/escapeLikePattern.js';
import { isRecordNotFoundError } from '../../shared/errors/databaseErrors.js';

import type {
  CreateVocabularyInput,
  ListVocabularyQuery,
  UpdateVocabularyInput,
} from './vocabulary.schemas.js';

/** A vocabulary row as stored (Prisma model type). The API shape is produced by the mapper. */
export type VocabularyRecord = Vocabulary;

export interface VocabularyListParams {
  search: ListVocabularyQuery['q'];
  sortBy: ListVocabularyQuery['sortBy'];
  sortOrder: ListVocabularyQuery['sortOrder'];
  skip: number;
  take: number;
}

/**
 * Every method is scoped to one user: a word that belongs to someone else behaves exactly like a
 * word that does not exist (null / not found), so ids cannot be probed across accounts.
 */
export interface VocabularyRepository {
  list(
    userId: string,
    params: VocabularyListParams,
  ): Promise<{ items: VocabularyRecord[]; total: number }>;
  findById(userId: string, id: string): Promise<VocabularyRecord | null>;
  create(userId: string, input: CreateVocabularyInput): Promise<VocabularyRecord>;
  /** Returns null when the user has no word with this id. */
  update(
    userId: string,
    id: string,
    input: UpdateVocabularyInput,
  ): Promise<VocabularyRecord | null>;
  /** Returns the deleted row (its imageKey is needed for file cleanup), or null if missing. */
  delete(userId: string, id: string): Promise<VocabularyRecord | null>;
  /**
   * Sets (or clears, with null) the image key and reports the key it replaced.
   * Returns null when the user has no word with this id.
   */
  replaceImageKey(
    userId: string,
    id: string,
    imageKey: string | null,
  ): Promise<{ record: VocabularyRecord; previousKey: string | null } | null>;
  /** True when one of the user's words uses this image key (the image route's access check). */
  ownsImage(userId: string, imageKey: string): Promise<boolean>;
}

export function createVocabularyRepository(prisma: PrismaClient): VocabularyRepository {
  return {
    async list(userId, { search, sortBy, sortOrder, skip, take }) {
      const where: Prisma.VocabularyWhereInput = { userId, ...buildSearchFilter(search) };
      // One snapshot for rows and total, so pagination meta matches the page content.
      const [items, total] = await prisma.$transaction([
        prisma.vocabulary.findMany({ where, orderBy: buildOrderBy(sortBy, sortOrder), skip, take }),
        prisma.vocabulary.count({ where }),
      ]);
      return { items, total };
    },

    findById(userId, id) {
      return prisma.vocabulary.findFirst({ where: { id, userId } });
    },

    create(userId, input) {
      return prisma.vocabulary.create({ data: { ...input, userId } });
    },

    async update(userId, id, input) {
      try {
        return await prisma.vocabulary.update({ where: { id, userId }, data: input });
      } catch (error) {
        if (isRecordNotFoundError(error)) return null;
        throw error;
      }
    },

    async delete(userId, id) {
      try {
        return await prisma.vocabulary.delete({ where: { id, userId } });
      } catch (error) {
        if (isRecordNotFoundError(error)) return null;
        throw error;
      }
    },

    replaceImageKey(userId, id, imageKey) {
      // Row lock (FOR UPDATE) so two concurrent uploads for the same word are serialized and
      // each sees the key it really replaced; otherwise one replaced file could be orphaned.
      return prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<{ image_key: string | null }[]>`
          SELECT image_key FROM vocabularies
          WHERE id = ${id}::uuid AND user_id = ${userId}::uuid FOR UPDATE`;
        const current = rows[0];
        if (current === undefined) return null;
        const record = await tx.vocabulary.update({ where: { id, userId }, data: { imageKey } });
        return { record, previousKey: current.image_key };
      });
    },

    async ownsImage(userId, imageKey) {
      const owned = await prisma.vocabulary.findFirst({
        where: { userId, imageKey },
        select: { id: true },
      });
      return owned !== null;
    },
  };
}

/**
 * Case-insensitive substring match (ILIKE) on the word, either meaning, IPA or word class. PostgreSQL's
 * case folding handles Vietnamese ("NGÂN" finds "ngân"). Wildcards in user input are escaped.
 */
function buildSearchFilter(search: string | undefined): Prisma.VocabularyWhereInput | undefined {
  if (search === undefined) return undefined;
  const contains = escapeLikePattern(search);
  return {
    OR: [
      { word: { contains, mode: 'insensitive' } },
      { vietnameseMeaning: { contains, mode: 'insensitive' } },
      { englishMeaning: { contains, mode: 'insensitive' } },
      { ipa: { contains, mode: 'insensitive' } },
      // Matches the stored English key ("noun"), not the translated label.
      { wordClass: { contains, mode: 'insensitive' } },
    ],
  };
}

/** Requested order + `id` as the final tie-breaker (deterministic pages); nulls sort last. */
function buildOrderBy(
  sortBy: VocabularyListParams['sortBy'],
  sortOrder: VocabularyListParams['sortOrder'],
): Prisma.VocabularyOrderByWithRelationInput[] {
  const primary: Prisma.VocabularyOrderByWithRelationInput =
    sortBy === 'lastReviewedAt'
      ? { lastReviewedAt: { sort: sortOrder, nulls: 'last' } }
      : { [sortBy]: sortOrder };
  return [primary, { id: sortOrder }];
}
