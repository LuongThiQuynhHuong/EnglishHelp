/**
 * Detects "the database cannot be used at all" errors (server down, database missing, bad
 * credentials), which map to `503 DATABASE_UNAVAILABLE` instead of a generic 500.
 *
 * Prisma 7 with the pg driver adapter reports these as PrismaClientKnownRequestError with a
 * structured `meta.driverAdapterError.cause.kind`, for raw and model queries alike, and model
 * queries additionally use P1xxx codes. We match on those structured fields, never on message
 * text. (Verified against Prisma 7.10.1: unreachable host → kind DatabaseNotReachable /
 * P1001; missing database → DatabaseDoesNotExist / P1003.)
 */
const UNAVAILABLE_ADAPTER_KINDS = new Set([
  'DatabaseNotReachable',
  'DatabaseDoesNotExist',
  'DatabaseAccessDenied',
  'AuthenticationFailed',
  'ConnectionClosed',
  'SocketTimeout',
  'TlsConnectionError',
]);

/** P1000 auth failed · P1001 unreachable · P1002 timed out · P1003 DB missing · P1017 closed. */
const UNAVAILABLE_PRISMA_CODES = new Set(['P1000', 'P1001', 'P1002', 'P1003', 'P1017']);

export function isDatabaseUnavailableError(error: unknown): boolean {
  if (!isRecord(error)) return false;
  if (error.name === 'PrismaClientInitializationError') return true;
  if (typeof error.code === 'string' && UNAVAILABLE_PRISMA_CODES.has(error.code)) return true;

  const meta = isRecord(error.meta) ? error.meta : undefined;
  const adapterError = isRecord(meta?.driverAdapterError) ? meta.driverAdapterError : undefined;
  const cause = isRecord(adapterError?.cause) ? adapterError.cause : undefined;
  return typeof cause?.kind === 'string' && UNAVAILABLE_ADAPTER_KINDS.has(cause.kind);
}

/**
 * P2025: the record targeted by update/delete does not exist. Repositories translate this into
 * `null` so services can decide on 404 (and concurrent deletes do not surface as 500).
 */
export function isRecordNotFoundError(error: unknown): boolean {
  return isRecord(error) && error.code === 'P2025';
}

/**
 * A unique constraint was violated (P2002, or the adapter's UniqueConstraintViolation kind).
 * Used to detect a concurrent duplicate review submission.
 */
export function isUniqueViolationError(error: unknown): boolean {
  if (!isRecord(error)) return false;
  if (error.code === 'P2002') return true;
  const meta = isRecord(error.meta) ? error.meta : undefined;
  const adapterError = isRecord(meta?.driverAdapterError) ? meta.driverAdapterError : undefined;
  const cause = isRecord(adapterError?.cause) ? adapterError.cause : undefined;
  return cause?.kind === 'UniqueConstraintViolation';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
