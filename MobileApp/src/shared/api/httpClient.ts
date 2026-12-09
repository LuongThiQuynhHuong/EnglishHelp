import { REQUEST_TIMEOUT_MS } from '@/config/constants';
import { env } from '@/config/env';

import { ApiError } from './ApiError';
import { notifyUnauthorized } from './unauthorized';

/**
 * Requests under /auth answer 401 as a normal result (wrong password, no session yet), not as
 * "your session ended", so they never trigger the sign-out handler.
 */
const AUTH_PATH_PREFIX = '/auth/';

const HTTP_NO_CONTENT = 204;
const HTTP_UNAUTHORIZED = 401;
/** The 2xx range that `Response.ok` covers. */
const HTTP_OK_MIN = 200;
const HTTP_OK_MAX = 299;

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
  const { url, response } = await send(path, { method, query, body, signal }, REQUEST_TIMEOUT_MS);

  if (response.status === HTTP_NO_CONTENT) {
    return { data: undefined as T };
  }

  const payload = await readJson(response);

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

/** A text file returned by the API (not a JSON envelope), e.g. the backup export. */
export interface DownloadedTextFile {
  text: string;
  /** From `Content-Disposition`, when the server sent one. */
  fileName: string | undefined;
  headers: ResponseHeaders;
}

/**
 * Downloads a text file endpoint. React Native has no Blob download or "save as", so the caller
 * writes the text to a file itself (shared/utils/shareTextFile.ts). Failures are reported exactly
 * like `apiRequest` (the API still answers errors with the JSON error envelope).
 */
export async function apiDownloadText(
  path: string,
  { query, signal }: Pick<RequestOptions, 'query' | 'signal'> = {},
): Promise<DownloadedTextFile> {
  // No timeout: building a large backup can take longer than an ordinary request.
  const { response } = await send(path, { method: 'GET', query, signal }, undefined);
  if (!response.ok) throw toApiError(response, await readJson(response));
  return {
    text: await response.text(),
    fileName: fileNameFromDisposition(response.headers.get('Content-Disposition')),
    headers: response.headers,
  };
}

/** The part of a response this file reads, whether `fetch` or `XMLHttpRequest` produced it. */
interface HttpResponse {
  status: number;
  ok: boolean;
  headers: ResponseHeaders;
  text(): Promise<string>;
}

export interface ResponseHeaders {
  get(name: string): string | null;
}

const ACCEPT_HEADERS = { Accept: 'application/json' } as const;

/**
 * Performs the request; only a missing response (network failure or no answer in time) throws
 * here. `timeoutMs` undefined means no timeout; multipart uploads never have one.
 */
async function send(
  path: string,
  { method = 'GET', query, body, signal }: RequestOptions,
  timeoutMs: number | undefined,
): Promise<{ url: string; response: HttpResponse }> {
  const url = buildUrl(path, query);

  try {
    const response =
      body instanceof FormData
        ? await sendMultipart(url, method, body, signal)
        : await fetchWithTimeout(
            url,
            {
              method,
              signal,
              // The session is an HttpOnly cookie. On a phone the native networking stack stores
              // it and sends it back, like a browser would (MobileApp/AI/Rules/networking-and-auth.md).
              // The app never reads or stores it itself.
              credentials: 'include',
              headers: {
                ...ACCEPT_HEADERS,
                ...(body !== undefined && { 'Content-Type': 'application/json' }),
              },
              body: body === undefined ? undefined : JSON.stringify(body),
            },
            timeoutMs,
          );
    if (response.status === HTTP_UNAUTHORIZED && !path.startsWith(AUTH_PATH_PREFIX)) {
      notifyUnauthorized();
    }
    return { url, response };
  } catch (error) {
    if (error instanceof RequestTimeoutError) {
      throw new ApiError({
        kind: 'network',
        message: `No answer from ${url} within ${String(timeoutMs)} ms`,
        cause: error,
      });
    }
    if (isAbortError(error)) throw error;
    throw new ApiError({ kind: 'network', message: `Cannot reach ${url}`, cause: error });
  }
}

class RequestTimeoutError extends Error {
  override name = 'RequestTimeoutError';
}

/**
 * `fetch` that gives up when the response headers do not arrive within `timeoutMs`.
 *
 * Why: React Native's OkHttp client sets no connect or read timeout, so a request to a server
 * that never answers waits forever (seen on the emulator with the backend stopped: the backend
 * gate stayed on "Connecting…"). The caller's own signal still cancels the request, and that
 * abort is re-thrown unchanged so a cancelled query stays silent.
 */
async function fetchWithTimeout(
  url: string,
  init: RequestInit & { signal?: AbortSignal | undefined },
  timeoutMs: number | undefined,
): Promise<Response> {
  if (timeoutMs === undefined) return fetch(url, init);

  const controller = new AbortController();
  // An object, not a `let`: TypeScript cannot see the timer callback change a local boolean.
  const timeout = { fired: false };
  const timer = setTimeout(() => {
    timeout.fired = true;
    controller.abort();
  }, timeoutMs);
  const forwardAbort = () => {
    controller.abort();
  };
  const callerSignal = init.signal;
  if (callerSignal?.aborted) controller.abort();
  callerSignal?.addEventListener('abort', forwardAbort);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    throw timeout.fired
      ? new RequestTimeoutError(`No response within ${String(timeoutMs)} ms`)
      : error;
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener('abort', forwardAbort);
  }
}

/**
 * Sends a multipart body with `XMLHttpRequest` instead of `fetch`.
 *
 * Why: Expo SDK 58 replaces the global `fetch` with `expo/fetch`, which rejects React Native's
 * `{ uri, name, type }` file parts ("Unsupported FormDataPart implementation"), so image uploads
 * and backup imports never left the phone. React Native's `XMLHttpRequest` still streams such a
 * part from disk, and with `withCredentials` it uses the same native cookie store as `fetch`
 * (without it, Android sends no cookies). The networking layer sets the multipart Content-Type,
 * boundary included.
 */
function sendMultipart(
  url: string,
  method: string,
  body: FormData,
  signal: AbortSignal | undefined,
): Promise<HttpResponse> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }
    const xhr = new XMLHttpRequest();
    const abort = () => {
      xhr.abort();
    };
    const settle = () => {
      signal?.removeEventListener('abort', abort);
    };
    xhr.onload = () => {
      settle();
      resolve(toHttpResponse(xhr));
    };
    xhr.onerror = () => {
      settle();
      reject(new TypeError('Network request failed'));
    };
    xhr.onabort = () => {
      settle();
      reject(createAbortError());
    };
    signal?.addEventListener('abort', abort);
    xhr.open(method, url);
    xhr.withCredentials = true;
    for (const [name, value] of Object.entries(ACCEPT_HEADERS)) xhr.setRequestHeader(name, value);
    xhr.send(body);
  });
}

function toHttpResponse(xhr: XMLHttpRequest): HttpResponse {
  const text = xhr.responseText;
  return {
    status: xhr.status,
    ok: xhr.status >= HTTP_OK_MIN && xhr.status <= HTTP_OK_MAX,
    headers: { get: (name) => xhr.getResponseHeader(name) },
    text: () => Promise.resolve(text),
  };
}

/** Same shape as RN's fetch abort, so `isAbortError` treats both transports alike. */
function createAbortError(): Error {
  const error = new Error('Aborted');
  error.name = 'AbortError';
  return error;
}

/** RN's fetch rejects an aborted request with an Error named "AbortError" (not a DOMException). */
function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

/** Parses a JSON body; anything that is not JSON reads as `undefined`. */
async function readJson(response: HttpResponse): Promise<unknown> {
  try {
    return JSON.parse(await response.text()) as unknown;
  } catch {
    return undefined;
  }
}

function toApiError(response: HttpResponse, payload: unknown): ApiError {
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

/**
 * Builds the URL by hand: React Native's `URL` implementation does not support `searchParams`
 * mutation, so `URLSearchParams`-style helpers cannot be relied on.
 */
export function buildUrl(path: string, query: RequestOptions['query']): string {
  const params = Object.entries(query ?? {})
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  const base = `${env.EXPO_PUBLIC_API_BASE_URL}${path}`;
  return params.length === 0 ? base : `${base}?${params.join('&')}`;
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
