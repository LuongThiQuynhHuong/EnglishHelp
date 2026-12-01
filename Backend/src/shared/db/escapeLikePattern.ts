/**
 * Escapes LIKE/ILIKE wildcards so user input is matched literally.
 *
 * Why: Prisma's `contains` wraps the value in `%…%` but does NOT escape `%` or `_` inside it
 * (verified with Prisma 7.10.1: searching "50%" also matched "50 xyz"). PostgreSQL's default
 * LIKE escape character is the backslash, so the backslash itself is escaped first.
 */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}
