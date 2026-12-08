import { buffer } from 'node:stream/consumers';

import {
  BACKUP_FILE_NAME_PREFIX,
  BACKUP_FORMAT_VERSION,
  IMAGE_TYPES,
  IMPORT_ISSUES_LIMIT,
  toWordClass,
} from '../../config/constants.js';
import type { Logger } from '../../lib/logger.js';
import { AppError } from '../../shared/errors/AppError.js';
import type { ImageStorage } from '../images/imageStorage.js';
import type { VocabularyRecord } from '../vocabulary/vocabulary.repository.js';

import type { BackupRepository, ImportedVocabularyRow } from './backup.repository.js';
import {
  parseBackupFile,
  validateBackupRecord,
  type BackupFileResult,
  type InvalidRecordReason,
  type ValidBackupRecord,
} from './backupSchema.v1.js';
import { duplicateKey, findDuplicates, type DuplicateReason } from './duplicateDetection.js';

export interface ImportIssue {
  /** 0-based position of the record in the file's `vocabularies` array. */
  index: number;
  reason: InvalidRecordReason | DuplicateReason;
  field?: string;
}

export interface ImportReport {
  imported: number;
  duplicates: number;
  invalid: number;
  /** In file order, at most IMPORT_ISSUES_LIMIT entries; the counts above are always exact. */
  issues: ImportIssue[];
}

export interface BackupExport {
  fileName: string;
  recordCount: number;
  /** The JSON document in pieces, one record at a time (images are read lazily). */
  chunks: AsyncIterable<string>;
}

/** Export and import act on the given user's words only (first parameter). */
export interface BackupService {
  exportBackup(userId: string): Promise<BackupExport>;
  importBackup(userId: string, file: Uint8Array): Promise<ImportReport>;
}

interface BackupServiceDeps {
  repository: BackupRepository;
  imageStorage: ImageStorage;
  maxImageBytes: number;
  now: () => Date;
  logger: Pick<Logger, 'warn'>;
}

type IndexedRecord = ValidBackupRecord & { index: number };

/** Backend/AI/Features/backup.md: versioned JSON export, validated all-or-nothing import. */
export function createBackupService({
  repository,
  imageStorage,
  maxImageBytes,
  now,
  logger,
}: BackupServiceDeps): BackupService {
  /** Base64 image for the export; a missing file is exported as "no image" and logged. */
  async function exportImage(record: VocabularyRecord) {
    if (record.imageKey === null) return null;
    const stored = await imageStorage.read(record.imageKey);
    if (stored === null) {
      logger.warn(
        { vocabularyId: record.id, imageKey: record.imageKey },
        'Image file missing; exported without image',
      );
      return null;
    }
    return {
      fileName: record.imageKey,
      mimeType: IMAGE_TYPES[stored.extension],
      dataBase64: (await buffer(stored.stream)).toString('base64'),
    };
  }

  async function removeQuietly(keys: readonly string[]): Promise<void> {
    await Promise.all(
      keys.map(async (key) => {
        try {
          await imageStorage.remove(key);
        } catch (error) {
          logger.warn({ err: error, imageKey: key }, 'Could not delete image of failed import');
        }
      }),
    );
  }

  return {
    async exportBackup(userId) {
      const exportedAt = now();
      const records = await repository.listForExport(userId);

      // One record at a time, so only one image is in memory at once.
      async function* chunks(): AsyncGenerator<string> {
        yield `{"version":${String(BACKUP_FORMAT_VERSION)},"exportedAt":${JSON.stringify(exportedAt.toISOString())},"vocabularies":[`;
        for (const [position, record] of records.entries()) {
          const entry = {
            id: record.id,
            word: record.word,
            vietnameseMeaning: record.vietnameseMeaning,
            englishMeaning: record.englishMeaning,
            wordClass: toWordClass(record.wordClass),
            ipa: record.ipa,
            createdAt: record.createdAt.toISOString(),
            updatedAt: record.updatedAt.toISOString(),
            reviewCount: record.reviewCount,
            correctCount: record.correctCount,
            incorrectCount: record.incorrectCount,
            lastReviewedAt: record.lastReviewedAt?.toISOString() ?? null,
            image: await exportImage(record),
          };
          yield `${position === 0 ? '' : ','}${JSON.stringify(entry)}`;
        }
        yield ']}';
      }

      return {
        fileName: backupFileName(exportedAt),
        recordCount: records.length,
        chunks: chunks(),
      };
    },

    async importBackup(userId, file) {
      // Step 1: file level. Any failure rejects the whole import before anything is written.
      const text = decodeUtf8(file);
      const parsed: BackupFileResult =
        text === null ? { ok: false, code: 'IMPORT_MALFORMED_JSON' } : parseBackupFile(text);
      if (!parsed.ok) {
        throw new AppError(parsed.code, `Backup file rejected: ${parsed.code}`);
      }

      // Step 2: record level. Invalid records are skipped and reported.
      const issues: ImportIssue[] = [];
      const valid: IndexedRecord[] = [];
      parsed.records.forEach((raw, index) => {
        const result = validateBackupRecord(raw, { maxImageBytes });
        if (result.ok) {
          valid.push({ ...result.record, index });
        } else {
          issues.push({
            index,
            reason: result.reason,
            ...(result.field && { field: result.field }),
          });
        }
      });
      const invalid = issues.length;

      // Step 3: duplicates against the user's own words and earlier records of the file.
      const stored = await repository.listIdentities(userId);
      const { unique, duplicates } = findDuplicates(valid, {
        ids: new Set(stored.map((row) => row.id)),
        keys: new Set(stored.map((row) => duplicateKey(row.word, row.vietnameseMeaning))),
      });
      for (const { candidate, reason } of duplicates) {
        issues.push({ index: candidate.index, reason });
      }

      // An id that is free for this user can still belong to ANOTHER account (the same backup
      // imported into two accounts). Ids are globally unique, so those rows get a new id.
      const idsInUse = await repository.findUsedIds(unique.map((record) => record.id));

      // Step 4: images first, then one transaction; on failure remove this import's images.
      const savedKeys: string[] = [];
      try {
        const rows: ImportedVocabularyRow[] = [];
        for (const record of unique) {
          const imageKey =
            record.image === null
              ? null
              : await imageStorage.save(record.image.data, record.image.extension);
          if (imageKey !== null) savedKeys.push(imageKey);
          rows.push(toRow(record, imageKey, idsInUse.has(record.id)));
        }
        await repository.insertMany(userId, rows);
      } catch (error) {
        await removeQuietly(savedKeys);
        throw error;
      }

      return {
        imported: unique.length,
        duplicates: duplicates.length,
        invalid,
        issues: issues.sort((a, b) => a.index - b.index).slice(0, IMPORT_ISSUES_LIMIT),
      };
    },
  };
}

/** Invalid UTF-8 is a malformed file, not something to import with replacement characters. */
function decodeUtf8(file: Uint8Array): string | null {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(file);
  } catch {
    return null;
  }
}

function toRow(
  record: ValidBackupRecord,
  imageKey: string | null,
  idTakenByAnotherAccount: boolean,
): ImportedVocabularyRow {
  return {
    id: idTakenByAnotherAccount ? null : record.id,
    word: record.word,
    vietnameseMeaning: record.vietnameseMeaning,
    englishMeaning: record.englishMeaning,
    wordClass: record.wordClass,
    ipa: record.ipa,
    imageKey,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    reviewCount: record.reviewCount,
    correctCount: record.correctCount,
    incorrectCount: record.incorrectCount,
    lastReviewedAt: record.lastReviewedAt,
  };
}

/** `english-helper-backup-20261202-093000.json` (UTC, so it is the same on every machine). */
export function backupFileName(date: Date): string {
  const stamp = date.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  return `${BACKUP_FILE_NAME_PREFIX}-${stamp}.json`;
}
