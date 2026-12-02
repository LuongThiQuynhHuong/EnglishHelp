import { vi } from 'vitest';

/** A request as seen by the fake API (path is relative to /api/v1). */
export interface MockRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  /** Parsed JSON body (undefined for multipart or no body). */
  body: unknown;
  /** Multipart body (file uploads). */
  form: FormData | undefined;
}

export type MockResponse =
  { status?: number; body?: unknown; headers?: Record<string, string> } | 'network-error';
export type MockHandler = (request: MockRequest) => MockResponse | undefined;

const API_PREFIX = '/api/v1';

/**
 * Replaces `fetch` with a fake backend. Handlers are tried in order; the first one returning a
 * response wins. Unmatched requests get a 404 ROUTE_NOT_FOUND envelope, like the real API.
 * Tests therefore exercise the real httpClient, data provider and Refine hooks.
 * (Globals are restored after each test via `unstubGlobals` in vite.config.ts.)
 */
export function mockApi(...handlers: MockHandler[]) {
  const calls: MockRequest[] = [];

  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const request: MockRequest = {
      method: init?.method ?? 'GET',
      path: url.pathname.startsWith(API_PREFIX)
        ? url.pathname.slice(API_PREFIX.length)
        : url.pathname,
      query: url.searchParams,
      body: typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
      form: init?.body instanceof FormData ? init.body : undefined,
    };
    calls.push(request);

    for (const handler of handlers) {
      const response = handler(request);
      if (response === 'network-error') {
        return Promise.reject(new TypeError('Failed to fetch'));
      }
      if (response !== undefined) {
        const status = response.status ?? 200;
        return Promise.resolve(
          new Response(status === 204 ? null : JSON.stringify(response.body), {
            status,
            headers: { 'Content-Type': 'application/json', ...response.headers },
          }),
        );
      }
    }
    return Promise.resolve(
      new Response(JSON.stringify({ error: { code: 'ROUTE_NOT_FOUND', message: 'not mocked' } }), {
        status: 404,
      }),
    );
  });

  vi.stubGlobal('fetch', fetchMock);
  return { calls, fetchMock };
}

/** Matches one method + path (exact string or RegExp) and returns a fixed response. */
export function route(
  method: string,
  path: string | RegExp,
  response: MockResponse | ((request: MockRequest) => MockResponse),
): MockHandler {
  return (request) => {
    const pathMatches = typeof path === 'string' ? request.path === path : path.test(request.path);
    if (request.method !== method || !pathMatches) return undefined;
    return typeof response === 'function' ? response(request) : response;
  };
}

/** GET /health → 200 (backend and database up). */
export const healthy = route('GET', '/health', {
  body: { data: { status: 'ok', database: 'up', time: '2026-12-01T00:00:00.000Z' } },
});

/** Wraps data in the success envelope. */
export function ok(data: unknown, meta?: Record<string, unknown>): MockResponse {
  return { body: meta === undefined ? { data } : { data, meta } };
}

/** Builds an error envelope response. */
export function apiError(
  status: number,
  code: string,
  details?: Record<string, unknown>,
): MockResponse {
  return { status, body: { error: { code, message: code, ...(details && { details }) } } };
}
