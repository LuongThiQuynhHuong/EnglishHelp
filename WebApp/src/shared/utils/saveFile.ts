/**
 * Saves a Blob as a file through the browser's normal download flow.
 *
 * Why not a plain link to the API: fetching first lets the app show its own localized error
 * (backend down, database down) instead of a broken browser download page.
 */
export function saveFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Revoke after the click has been processed, so the download can start.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}
