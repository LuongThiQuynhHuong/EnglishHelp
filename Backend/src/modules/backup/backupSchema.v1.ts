import { z } from 'zod';

import {
  BACKUP_FORMAT_VERSION,
  BACKUP_IMAGE_FILE_NAME_MAX,
  INT32_MAX,
  WORD_CLASSES,
  type ImageExtension,
  type WordClass,
} from '../../config/constants.js';
import { validateImage } from '../images/imageValidation.js';
import { ipa, vocabularyTextFields } from '../vocabulary/vocabulary.schemas.js';

/**
 * Backup format version 1 (Backend/AI/Features/backup.md). Pure: text in, decisions out.
 *
 * Validation happens in two levels, because their failures mean different things:
 * - file level (`parseBackupFile`): the file as a whole is unusable → reject everything;
 * - record level (`validateBackupRecord`): one record is bad → skip and report only that one.
 */

// -------------------------------------------------------------------------------------------
// File level
// -------------------------------------------------------------------------------------------

export type BackupFileError =
  'IMPORT_MALFORMED_JSON' | 'IMPORT_UNSUPPORTED_VERSION' | 'IMPORT_INVALID_STRUCTURE';

export type BackupFileResult =
  { ok: true; records: unknown[] } | { ok: false; code: BackupFileError };

/** Parses the file text and checks the top-level shape. Records are NOT validated here. */
export function parseBackupFile(text: string): BackupFileResult {
  let parsed: unknown;
  try {
    // Editors on Windows may prepend a byte order mark, which JSON.parse rejects.
    parsed = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    return { ok: false, code: 'IMPORT_MALFORMED_JSON' };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, code: 'IMPORT_INVALID_STRUCTURE' };
  }
  const file = parsed as Record<string, unknown>;
  // Future versions add an upgrader here (v1 → v2) instead of being rejected.
  if (file.version !== BACKUP_FORMAT_VERSION) {
    return { ok: false, code: 'IMPORT_UNSUPPORTED_VERSION' };
  }
  if (!Array.isArray(file.vocabularies)) {
    return { ok: false, code: 'IMPORT_INVALID_STRUCTURE' };
  }
  return { ok: true, records: file.vocabularies };
}

// -------------------------------------------------------------------------------------------
// Record level
// -------------------------------------------------------------------------------------------

const counter = z.int().min(0).max(INT32_MAX);
const timestamp = z.iso.datetime({ offset: true });
// Strict base64 (Buffer.from would silently skip invalid characters).
const base64 = z.string().regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/);

const recordSchema = z.object({
  id: z.uuid().transform((value) => value.toLowerCase()),
  ...vocabularyTextFields,
  // Added after the first v1 files were written, so a missing value means "none" (null), not an
  // error: old backups must keep importing. A present but unknown word class is still invalid.
  wordClass: z
    .enum(WORD_CLASSES)
    .nullish()
    .transform((value) => value ?? null),
  ipa,
  createdAt: timestamp,
  updatedAt: timestamp,
  reviewCount: counter,
  correctCount: counter,
  incorrectCount: counter,
  lastReviewedAt: timestamp.nullable(),
  // A missing `image` means "no image", like null.
  image: z
    .object({
      fileName: z.string().min(1).max(BACKUP_IMAGE_FILE_NAME_MAX),
      mimeType: z.string().min(1),
      dataBase64: base64.min(1),
    })
    .nullish()
    .transform((value) => value ?? null),
});

/** A record that passed every check, ready to insert. */
export interface ValidBackupRecord {
  id: string;
  word: string;
  vietnameseMeaning: string;
  englishMeaning: string;
  wordClass: WordClass | null;
  ipa: string | null;
  createdAt: Date;
  updatedAt: Date;
  reviewCount: number;
  correctCount: number;
  incorrectCount: number;
  lastReviewedAt: Date | null;
  image: { data: Buffer; extension: ImageExtension } | null;
}

export type InvalidRecordReason = 'INVALID_FIELD' | 'INCONSISTENT_STATISTICS' | 'INVALID_IMAGE';

export type RecordValidationResult =
  | { ok: true; record: ValidBackupRecord }
  | { ok: false; reason: InvalidRecordReason; field?: string };

/**
 * Validates one record with the same rules as the API (text limits after trimming), plus the
 * statistics invariants the database enforces, plus the same image checks as an upload.
 * Problems are reported, never repaired, so an import is predictable.
 */
export function validateBackupRecord(
  raw: unknown,
  options: { maxImageBytes: number },
): RecordValidationResult {
  const parsed = recordSchema.safeParse(raw);
  if (!parsed.success) {
    const path = parsed.error.issues[0]?.path.map(String).join('.');
    return { ok: false, reason: 'INVALID_FIELD', ...(path ? { field: path } : {}) };
  }
  const value = parsed.data;

  if (value.correctCount + value.incorrectCount !== value.reviewCount) {
    return { ok: false, reason: 'INCONSISTENT_STATISTICS', field: 'reviewCount' };
  }
  if ((value.reviewCount === 0) !== (value.lastReviewedAt === null)) {
    return { ok: false, reason: 'INCONSISTENT_STATISTICS', field: 'lastReviewedAt' };
  }

  let image: ValidBackupRecord['image'] = null;
  if (value.image !== null) {
    const data = Buffer.from(value.image.dataBase64, 'base64');
    const check = validateImage({
      data,
      mimeType: value.image.mimeType,
      fileName: value.image.fileName,
      maxBytes: options.maxImageBytes,
    });
    if (!check.ok) return { ok: false, reason: 'INVALID_IMAGE', field: 'image' };
    image = { data, extension: check.extension };
  }

  return {
    ok: true,
    record: {
      id: value.id,
      word: value.word,
      vietnameseMeaning: value.vietnameseMeaning,
      englishMeaning: value.englishMeaning,
      wordClass: value.wordClass,
      ipa: value.ipa,
      createdAt: new Date(value.createdAt),
      updatedAt: new Date(value.updatedAt),
      reviewCount: value.reviewCount,
      correctCount: value.correctCount,
      incorrectCount: value.incorrectCount,
      lastReviewedAt: value.lastReviewedAt === null ? null : new Date(value.lastReviewedAt),
      image,
    },
  };
}
