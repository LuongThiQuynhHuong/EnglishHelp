export interface HighlightSegment {
  text: string;
  match: boolean;
}

/**
 * Splits `text` into segments, marking every case-insensitive occurrence of `query`.
 * Matching mirrors the backend search (case-insensitive substring), so what is highlighted is
 * why the row matched.
 *
 * Lower-casing can change string length for a few characters (e.g. "İ"); positions would then be
 * wrong, so in that rare case the text is returned unhighlighted rather than mis-highlighted.
 */
export function splitHighlights(text: string, query: string): HighlightSegment[] {
  const needle = query.trim().toLocaleLowerCase();
  const haystack = text.toLocaleLowerCase();
  if (needle === '' || haystack.length !== text.length) return [{ text, match: false }];

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    if (index > cursor) segments.push({ text: text.slice(cursor, index), match: false });
    segments.push({ text: text.slice(index, index + needle.length), match: true });
    cursor = index + needle.length;
    index = haystack.indexOf(needle, cursor);
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), match: false });
  return segments.length > 0 ? segments : [{ text, match: false }];
}
