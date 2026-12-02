import { env } from '@/config/env.ts';

import { ApiError } from './ApiError.ts';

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
  const url = buildUrl(path, query);
  // For FormData the browser must set Content-Type itself (it adds the multipart boundary).
  const isMultipart = body instanceof FormData;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && !isMultipart && { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : isMultipart ? body : JSON.stringify(body),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError({ kind: 'network', message: `Cannot reach ${url}`, cause: error });
  }

  if (response.status === 204) {
    return { data: undefined as T };
  }

  const payload: unknown = await response.json().catch(() => undefined);

  if (!response.ok) {
    const error = isErrorEnvelope(payload) ? payload.error : undefined;
    throw new ApiError({
      kind: 'api',
      status: response.status,
      code: error?.code,
      message: error?.message ?? `HTTP ${String(response.status)}`,
      details: error?.details,
    });
  }

  if (!isSuccessEnvelope(payload)) {
    throw new ApiError({
      kind: 'invalid-response',
      status: response.status,
      message: `Unexpected response from ${url}`,
    });
  }
  return payload as ApiResponse<T>;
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
