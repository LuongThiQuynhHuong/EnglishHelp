import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Thrown when the phone has no share sheet (the caller shows its own translated message). */
export class SharingUnavailableError extends Error {
  constructor() {
    super('Sharing is not available on this device');
    this.name = 'SharingUnavailableError';
  }
}

interface ShareTextFileOptions {
  text: string;
  fileName: string;
  mimeType: string;
  /** Translated title of the Android share sheet. */
  dialogTitle: string;
}

/**
 * A phone has no "Save as" dialog for downloaded data. The text is written to a file in the app's
 * cache folder and handed to the system share sheet, where the person picks Drive, Files, email
 * and so on. The cache file is overwritten by the next export and may be removed by the system.
 */
export async function shareTextFile({
  text,
  fileName,
  mimeType,
  dialogTitle,
}: ShareTextFileOptions): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new SharingUnavailableError();
  const file = new File(Paths.cache, toSafeFileName(fileName));
  file.create({ overwrite: true });
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle });
}

/** The name comes from a response header: keep it inside the cache folder. */
export function toSafeFileName(fileName: string): string {
  return fileName.replace(/[/\\]/g, '_');
}
