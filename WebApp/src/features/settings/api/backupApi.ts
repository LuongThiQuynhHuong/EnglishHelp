import { BACKUP_RECORD_COUNT_HEADER, BACKUP_UPLOAD } from '@/config/constants.ts';
import { apiDownload, apiRequest } from '@/shared/api/httpClient.ts';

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
  blob: Blob;
  fileName: string;
  recordCount: number | undefined;
}

/** Fallback when the server sends no file name (it always should). */
const DEFAULT_BACKUP_FILE_NAME = 'english-helper-backup.json';

export async function exportBackup(): Promise<ExportedBackup> {
  const file = await apiDownload('/backup/export');
  const header = file.headers.get(BACKUP_RECORD_COUNT_HEADER);
  const count = header === null ? Number.NaN : Number(header);
  return {
    blob: file.blob,
    fileName: file.fileName ?? DEFAULT_BACKUP_FILE_NAME,
    recordCount: Number.isInteger(count) ? count : undefined,
  };
}

/** Uploads the file as-is: the backend parses and validates it (it is authoritative). */
export async function importBackup(file: File): Promise<ImportReport> {
  const form = new FormData();
  form.append(BACKUP_UPLOAD.field, file);
  return (await apiRequest<ImportReport>('/backup/import', { method: 'POST', body: form })).data;
}
