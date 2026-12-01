import { AppError } from '../../shared/errors/AppError.js';
import { toSkipTake, type PageMeta } from '../../shared/http/pagination.js';

import type { VocabularyRecord, VocabularyRepository } from './vocabulary.repository.js';
import type {
  CreateVocabularyInput,
  ListVocabularyQuery,
  UpdateVocabularyInput,
} from './vocabulary.schemas.js';

export interface VocabularyService {
  list(query: ListVocabularyQuery): Promise<{ items: VocabularyRecord[]; meta: PageMeta }>;
  get(id: string): Promise<VocabularyRecord>;
  create(input: CreateVocabularyInput): Promise<VocabularyRecord>;
  update(id: string, input: UpdateVocabularyInput): Promise<VocabularyRecord>;
  delete(id: string): Promise<void>;
}

/**
 * Vocabulary business logic. Deliberately thin today: the rules (required fields, trimming,
 * duplicates allowed, counters not writable) are enforced by the schemas and the repository.
 * Phase 5 adds image cleanup on delete here.
 */
export function createVocabularyService({
  repository,
}: {
  repository: VocabularyRepository;
}): VocabularyService {
  return {
    async list({ q, page, pageSize, sortBy, sortOrder }) {
      const { items, total } = await repository.list({
        search: q,
        sortBy,
        sortOrder,
        ...toSkipTake({ page, pageSize }),
      });
      return { items, meta: { page, pageSize, total } };
    },

    async get(id) {
      return orNotFound(await repository.findById(id), id);
    },

    create(input) {
      return repository.create(input);
    },

    async update(id, input) {
      return orNotFound(await repository.update(id, input), id);
    },

    async delete(id) {
      orNotFound(await repository.delete(id), id);
    },
  };
}

function orNotFound(record: VocabularyRecord | null, id: string): VocabularyRecord {
  if (record === null) {
    throw new AppError('VOCABULARY_NOT_FOUND', `Vocabulary ${id} not found`, { id });
  }
  return record;
}
