import type { Logger } from '../../lib/logger.js';
import { AppError } from '../../shared/errors/AppError.js';
import { toSkipTake, type PageMeta } from '../../shared/http/pagination.js';
import type { ImageStorage } from '../images/imageStorage.js';
import { validateImage } from '../images/imageValidation.js';

import type { VocabularyRecord, VocabularyRepository } from './vocabulary.repository.js';
import type {
  CreateVocabularyInput,
  ListVocabularyQuery,
  UpdateVocabularyInput,
} from './vocabulary.schemas.js';

/** An uploaded file as received from the HTTP layer (no Express types here). */
export interface ImageUpload {
  data: Uint8Array;
  mimeType: string;
  fileName: string;
}

export interface VocabularyService {
  list(query: ListVocabularyQuery): Promise<{ items: VocabularyRecord[]; meta: PageMeta }>;
  get(id: string): Promise<VocabularyRecord>;
  create(input: CreateVocabularyInput): Promise<VocabularyRecord>;
  update(id: string, input: UpdateVocabularyInput): Promise<VocabularyRecord>;
  delete(id: string): Promise<void>;
  setImage(id: string, upload: ImageUpload): Promise<VocabularyRecord>;
  removeImage(id: string): Promise<VocabularyRecord>;
}

interface VocabularyServiceDeps {
  repository: VocabularyRepository;
  imageStorage: ImageStorage;
  maxImageBytes: number;
  logger: Pick<Logger, 'warn'>;
}

/**
 * Vocabulary business logic: text rules live in the schemas; this service owns the image
 * lifecycle, whose ORDER is what keeps disk and database consistent (images.md → Lifecycle):
 *   write new file → update DB → only after commit, delete the old file.
 * If the DB step fails, the new file is removed. If deleting an old file fails, we only log it:
 * an orphan file is harmless, a DB row pointing at a missing file is not.
 */
export function createVocabularyService({
  repository,
  imageStorage,
  maxImageBytes,
  logger,
}: VocabularyServiceDeps): VocabularyService {
  async function removeFileQuietly(key: string | null): Promise<void> {
    if (key === null) return;
    try {
      await imageStorage.remove(key);
    } catch (error) {
      logger.warn({ err: error, imageKey: key }, 'Could not delete image file; it is now orphaned');
    }
  }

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
      const deleted = orNotFound(await repository.delete(id), id);
      await removeFileQuietly(deleted.imageKey);
    },

    async setImage(id, upload) {
      const validation = validateImage({ ...upload, maxBytes: maxImageBytes });
      if (!validation.ok) {
        throw new AppError(validation.code, 'Image rejected', { maxBytes: maxImageBytes });
      }

      const newKey = await imageStorage.save(upload.data, validation.extension);
      let replaced: Awaited<ReturnType<VocabularyRepository['replaceImageKey']>>;
      try {
        replaced = await repository.replaceImageKey(id, newKey);
      } catch (error) {
        await removeFileQuietly(newKey);
        throw error;
      }
      if (replaced === null) {
        await removeFileQuietly(newKey);
        throw notFound(id);
      }
      await removeFileQuietly(replaced.previousKey);
      return replaced.record;
    },

    async removeImage(id) {
      const current = orNotFound(await repository.findById(id), id);
      if (current.imageKey === null) {
        throw new AppError('IMAGE_NOT_FOUND', `Vocabulary ${id} has no image`, { id });
      }
      const replaced = await repository.replaceImageKey(id, null);
      if (replaced === null) throw notFound(id);
      await removeFileQuietly(replaced.previousKey);
      return replaced.record;
    },
  };
}

function notFound(id: string): AppError {
  return new AppError('VOCABULARY_NOT_FOUND', `Vocabulary ${id} not found`, { id });
}

function orNotFound(record: VocabularyRecord | null, id: string): VocabularyRecord {
  if (record === null) throw notFound(id);
  return record;
}
