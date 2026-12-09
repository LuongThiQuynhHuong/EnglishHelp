import {
  BACKUP_FALLBACK_FILE_NAME,
  BACKUP_RECORD_COUNT_HEADER,
  BACKUP_UPLOAD,
} from '@/config/constants';
import { apiDownloadText, apiRequest } from '@/shared/api/httpClient';

/** Backup endpoints (Backend/AI/Features/backup.md). */

export type ImportIssueReason =
  'INVALID_FIELD' | 'INCONSISTENT_STATISTICS' | 'INVALID_IMAGE' | 'DUPLICATE_ID' | 'DUPLICATE_WORD';

export interface ImportReport {
  imported: number;
  duplicates: number;
  invalid: number;
  /** In file order, at most 100; the counts are always exact. */
  issues: { index: number; reason: ImportIssueReason; field?: string }[];
}

export interface ExportedBackup {
  text: string;
  fileName: string;
  recordCount: number | undefined;
}

/** A file chosen with the document picker (a local `file://` or `content://` URI). */
export interface BackupFile {
  uri: string;
  name: string;
  mimeType?: string;
}

export async function exportBackup(): Promise<ExportedBackup> {
  const file = await apiDownloadText('/backup/export');
  const header = file.headers.get(BACKUP_RECORD_COUNT_HEADER);
  const count = header === null ? Number.NaN : Number(header);
  return {
    text: file.text,
    fileName: file.fileName ?? BACKUP_FALLBACK_FILE_NAME,
    recordCount: Number.isInteger(count) ? count : undefined,
  };
}

/** Uploads the file as-is: the backend parses and validates it (it is authoritative). */
export async function importBackup(file: BackupFile): Promise<ImportReport> {
  const form = new FormData();
  // React Native's FormData takes a `{ uri, name, type }` object for a file part and streams the
  // file from disk; the DOM typings only know Blob, hence the cast.
  form.append(BACKUP_UPLOAD.field, {
    uri: file.uri,
    name: file.name,
    type: file.mimeType ?? BACKUP_UPLOAD.mimeType,
  } as unknown as Blob);
  return (await apiRequest<ImportReport>('/backup/import', { method: 'POST', body: form })).data;
}
