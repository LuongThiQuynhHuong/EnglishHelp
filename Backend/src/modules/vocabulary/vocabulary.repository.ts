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

export interface VocabularyRepository {
  list(params: VocabularyListParams): Promise<{ items: VocabularyRecord[]; total: number }>;
  findById(id: string): Promise<VocabularyRecord | null>;
  create(input: CreateVocabularyInput): Promise<VocabularyRecord>;
  /** Returns null when the id does not exist. */
  update(id: string, input: UpdateVocabularyInput): Promise<VocabularyRecord | null>;
  /** Returns the deleted row (needed later for image cleanup), or null when it did not exist. */
  delete(id: string): Promise<VocabularyRecord | null>;
}

export function createVocabularyRepository(prisma: PrismaClient): VocabularyRepository {
  return {
    async list({ search, sortBy, sortOrder, skip, take }) {
      const where = buildSearchFilter(search);
      // One snapshot for rows and total, so pagination meta matches the page content.
      const [items, total] = await prisma.$transaction([
        prisma.vocabulary.findMany({ where, orderBy: buildOrderBy(sortBy, sortOrder), skip, take }),
        prisma.vocabulary.count({ where }),
      ]);
      return { items, total };
    },

    findById(id) {
      return prisma.vocabulary.findUnique({ where: { id } });
    },

    create(input) {
      return prisma.vocabulary.create({ data: input });
    },

    async update(id, input) {
      try {
        return await prisma.vocabulary.update({ where: { id }, data: input });
      } catch (error) {
        if (isRecordNotFoundError(error)) return null;
        throw error;
      }
    },

    async delete(id) {
      try {
        return await prisma.vocabulary.delete({ where: { id } });
      } catch (error) {
        if (isRecordNotFoundError(error)) return null;
        throw error;
      }
    },
  };
}

/**
 * Case-insensitive substring match (ILIKE) on the word OR either meaning. PostgreSQL's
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
