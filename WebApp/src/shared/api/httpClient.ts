import { env } from '@/config/env.ts';

import { ApiError } from './ApiError.ts';
import { notifyUnauthorized } from './unauthorized.ts';

/**
 * Requests under /auth answer 401 as a normal result (wrong password, no session yet), not as
 * "your session ended", so they never trigger the sign-out handler.
 */
const AUTH_PATH_PREFIX = '/auth/';

/** Success envelope `{ data, meta? }` (Backend/AI/Rules/api.md). */
export interface ApiResponse<T> {
  data: T;
  meta?: Record<string, unknown>;
}

type QueryValue = string | number | boolean | undefined | null;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  /** Undefined, null and empty-string values are omitted from the query string. */
  query?: Record<string, QueryValue>;
  /** Serialized as JSON, except FormData, which is sent as multipart (file uploads). */
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * The single place that talks HTTP to the backend.
 *
 * Every failure becomes an `ApiError`, so callers handle one error type: no response at all
 * (`network`), an error envelope (`api`, with the backend's code), or an unexpected payload
 * (`invalid-response`). Aborts are re-thrown unchanged so cancelled queries stay silent.
 *
 * `T` is the caller's declaration of the response shape documented in the backend feature
 * docs; it is not checked at runtime.
 */
export async function apiRequest<T>(
  path: string,
  { method = 'GET', query, body, signal }: RequestOptions = {},
): Promise<ApiResponse<T>> {
  const { url, response } = await send(path, { method, query, body, signal });

  if (response.status === 204) {
    return { data: undefined as T };
  }

  const payload: unknown = await response.json().catch(() => undefined);

  if (!response.ok) throw toApiError(response, payload);

  if (!isSuccessEnvelope(payload)) {
    throw new ApiError({
      kind: 'invalid-response',
      status: response.status,
      message: `Unexpected response from ${url}`,
    });
  }
  return payload as ApiResponse<T>;
}

/** A file returned by the API (not a JSON envelope), e.g. the backup export. */
export interface DownloadedFile {
  blob: Blob;
  /** From `Content-Disposition`, when the server sent one. */
  fileName: string | undefined;
  headers: Headers;
}

/**
 * Downloads a file endpoint. Failures are reported exactly like `apiRequest` (the API still
 * answers errors with the JSON error envelope), so callers can show the same messages.
 */
export async function apiDownload(
  path: string,
  { query, signal }: Pick<RequestOptions, 'query' | 'signal'> = {},
): Promise<DownloadedFile> {
  const { response } = await send(path, { method: 'GET', query, signal });
  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => undefined);
    throw toApiError(response, payload);
  }
  return {
    blob: await response.blob(),
    fileName: fileNameFromDisposition(response.headers.get('Content-Disposition')),
    headers: response.headers,
  };
}

/** Performs the request; only a missing response (network failure) throws here. */
async function send(
  path: string,
  { method = 'GET', query, body, signal }: RequestOptions,
): Promise<{ url: string; response: Response }> {
  const url = buildUrl(path, query);
  // For FormData the browser must set Content-Type itself (it adds the multipart boundary).
  const isMultipart = body instanceof FormData;

  try {
    const response = await fetch(url, {
      method,
      signal,
      // The session is an HttpOnly cookie; the WebApp and the API are different origins, so the
      // browser sends it only when asked to (the API allows it via CORS credentials).
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && !isMultipart && { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : isMultipart ? body : JSON.stringify(body),
    });
    if (response.status === 401 && !path.startsWith(AUTH_PATH_PREFIX)) notifyUnauthorized();
    return { url, response };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError({ kind: 'network', message: `Cannot reach ${url}`, cause: error });
  }
}

function toApiError(response: Response, payload: unknown): ApiError {
  const error = isErrorEnvelope(payload) ? payload.error : undefined;
  return new ApiError({
    kind: 'api',
    status: response.status,
    code: error?.code,
    message: error?.message ?? `HTTP ${String(response.status)}`,
    details: error?.details,
  });
}

/** `attachment; filename="backup.json"` → `backup.json`. */
function fileNameFromDisposition(header: string | null): string | undefined {
  return header === null ? undefined : /filename="([^"]+)"/.exec(header)?.[1];
}

function buildUrl(path: string, query: RequestOptions['query']): string {
  const url = new URL(`${env.VITE_API_BASE_URL}${path}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function isSuccessEnvelope(payload: unknown): payload is ApiResponse<unknown> {
  return typeof payload === 'object' && payload !== null && 'data' in payload;
}

interface ErrorEnvelope {
  error: { code?: string; message?: string; details?: Record<string, unknown> };
}

function isErrorEnvelope(payload: unknown): payload is ErrorEnvelope {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    'error' in payload &&
    typeof payload.error === 'object' &&
    payload.error !== null
  );
}
