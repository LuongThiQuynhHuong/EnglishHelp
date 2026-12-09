/**
 * Locale-aware date formatting with the built-in Intl API (no extra dependency).
 * The API sends UTC ISO strings; the browser shows them in the user's local time zone.
 */
export function formatDate(iso: string, language: string): string {
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium' }).format(new Date(iso));
}

export function formatDateTime(iso: string, language: string): string {
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(iso),
  );
}
