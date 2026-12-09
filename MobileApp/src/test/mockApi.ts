import { env } from '@/config/env';

/** A request as seen by the fake API (path is relative to /api/v1). */
export interface MockRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  /** Parsed JSON body (undefined for multipart or no body). */
  body: unknown;
  /** Multipart body (file uploads). */
  form: FormData | undefined;
  /** 'include' when the session cookie is sent (fetch `credentials`, XHR `withCredentials`). */
  credentials: RequestCredentials | undefined;
  headers: Record<string, string>;
  /**
   * Which API the app used. Multipart must go through XMLHttpRequest: on a device, Expo's fetch
   * rejects React Native's file parts (httpClient.ts, sendMultipart).
   */
  transport: 'fetch' | 'xhr';
}

/** `'hang'`: the server never answers; the request ends only when it is aborted. */
export type MockResponse =
  | { status?: number; body?: unknown; text?: string; headers?: Record<string, string> }
  | 'network-error'
  | 'hang';
export type MockHandler = (request: MockRequest) => MockResponse | undefined;

const HTTP_OK = 200;
const HTTP_NO_CONTENT = 204;
const HTTP_NOT_FOUND = 404;

/** The account every test is signed in as, unless the test says otherwise. */
export const TEST_USER = { id: '0193b1c2-0000-7000-8000-0000000000aa', email: 'ann@example.test' };

/**
 * Default backend: /health is up, GET /auth/me answers with TEST_USER and logout succeeds, so
 * tests of signed-in screens need no setup. A test that needs a signed-out visitor puts its own
 * `route('GET', '/auth/me', apiError(401, 'UNAUTHENTICATED'))` first.
 */
const defaults: MockHandler[] = [
  (request) =>
    request.method === 'GET' && request.path === '/health'
      ? { body: { data: { status: 'ok', database: 'up' } } }
      : undefined,
  (request) =>
    request.method === 'GET' && request.path === '/auth/me'
      ? { body: { data: TEST_USER } }
      : undefined,
  (request) =>
    request.method === 'POST' && request.path === '/auth/logout'
      ? { status: HTTP_NO_CONTENT }
      : undefined,
];

const NOT_MOCKED: MockResponse = {
  status: HTTP_NOT_FOUND,
  body: { error: { code: 'ROUTE_NOT_FOUND', message: 'not mocked' } },
};

/** A response ready to hand back: status, body text (null for 204) and headers. */
interface ResolvedResponse {
  status: number;
  text: string | null;
  headers: Record<string, string>;
}

function resolve(response: Exclude<MockResponse, 'network-error' | 'hang'>): ResolvedResponse {
  const status = response.status ?? HTTP_OK;
  return {
    status,
    text: status === HTTP_NO_CONTENT ? null : (response.text ?? JSON.stringify(response.body)),
    headers: { 'Content-Type': 'application/json', ...response.headers },
  };
}

function abortError(): Error {
  const error = new Error('Aborted');
  error.name = 'AbortError';
  return error;
}

function splitUrl(url: string): { path: string; query: URLSearchParams } {
  const [path = '', search = ''] = url.slice(env.EXPO_PUBLIC_API_BASE_URL.length).split('?');
  return { path, query: new URLSearchParams(search) };
}

/**
 * Replaces `fetch` and `XMLHttpRequest` with a fake backend. Handlers are tried in order; the
 * first one returning a response wins; the defaults (above) come last. Unmatched requests get a
 * 404 ROUTE_NOT_FOUND envelope, like the real API. Tests therefore exercise the real httpClient
 * and hooks. `fetch` is restored by `restoreMocks` (jest.config.js); `XMLHttpRequest` (absent
 * in Jest's Node environment) is removed again by src/test/setup.ts.
 */
export function mockApi(...handlers: MockHandler[]) {
  const calls: MockRequest[] = [];

  const answer = (request: MockRequest): MockResponse => {
    calls.push(request);
    for (const handler of [...handlers, ...defaults]) {
      const response = handler(request);
      if (response !== undefined) return response;
    }
    return NOT_MOCKED;
  };

  const fetchMock = jest.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const response = answer({
      method: init?.method ?? 'GET',
      ...splitUrl(url),
      body: typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
      form: init?.body instanceof FormData ? init.body : undefined,
      credentials: init?.credentials,
      headers: { ...(init?.headers as Record<string, string> | undefined) },
      transport: 'fetch',
    });
    if (response === 'network-error') {
      return Promise.reject(new TypeError('Network request failed'));
    }
    if (response === 'hang') {
      // Like a real fetch, the request ends only through its signal (at once if already aborted).
      return new Promise<Response>((_, reject) => {
        if (init?.signal?.aborted) reject(abortError());
        init?.signal?.addEventListener('abort', () => {
          reject(abortError());
        });
      });
    }
    const { status, text, headers } = resolve(response);
    return Promise.resolve(new Response(text, { status, headers }));
  });

  /** The subset of React Native's XMLHttpRequest that httpClient uses. */
  class FakeXMLHttpRequest {
    status = 0;
    responseText = '';
    withCredentials = false;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    onabort: (() => void) | null = null;
    private method = 'GET';
    private url = '';
    private requestHeaders: Record<string, string> = {};
    private responseHeaders: Record<string, string> = {};
    private done = false;

    open(method: string, url: string) {
      this.method = method;
      this.url = url;
    }

    setRequestHeader(name: string, value: string) {
      this.requestHeaders[name] = value;
    }

    getResponseHeader(name: string): string | null {
      const key = Object.keys(this.responseHeaders).find(
        (header) => header.toLowerCase() === name.toLowerCase(),
      );
      return key === undefined ? null : (this.responseHeaders[key] ?? null);
    }

    abort() {
      if (this.done) return;
      this.done = true;
      this.onabort?.();
    }

    send(body?: unknown) {
      const response = answer({
        method: this.method,
        ...splitUrl(this.url),
        body: typeof body === 'string' ? (JSON.parse(body) as unknown) : undefined,
        form: body instanceof FormData ? body : undefined,
        credentials: this.withCredentials ? 'include' : 'omit',
        headers: { ...this.requestHeaders },
        transport: 'xhr',
      });
      if (response === 'hang') return;
      // Asynchronous like the real one: events fire after send() returns.
      void Promise.resolve().then(() => {
        if (this.done) return;
        this.done = true;
        if (response === 'network-error') {
          this.onerror?.();
          return;
        }
        const { status, text, headers } = resolve(response);
        this.status = status;
        this.responseText = text ?? '';
        this.responseHeaders = headers;
        this.onload?.();
      });
    }
  }

  jest.spyOn(globalThis, 'fetch').mockImplementation(fetchMock);
  globalThis.XMLHttpRequest = FakeXMLHttpRequest as unknown as typeof XMLHttpRequest;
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
