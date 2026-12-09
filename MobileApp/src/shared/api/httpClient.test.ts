import { REQUEST_TIMEOUT_MS } from '@/config/constants';
import { apiError, mockApi, ok, route } from '@/test/mockApi';

import { ApiError } from './ApiError';
import { apiDownloadText, apiRequest } from './httpClient';
import { setUnauthorizedHandler } from './unauthorized';

describe('apiRequest', () => {
  it('returns the success envelope', async () => {
    mockApi(route('GET', '/vocabularies', ok([{ id: '1' }], { total: 1 })));

    await expect(apiRequest('/vocabularies')).resolves.toEqual({
      data: [{ id: '1' }],
      meta: { total: 1 },
    });
  });

  it('builds the query string, skipping empty values', async () => {
    const { calls } = mockApi(route('GET', '/vocabularies', ok([])));

    await apiRequest('/vocabularies', { query: { page: 2, q: '', sortBy: undefined, x: null } });

    expect(calls[0]?.query.toString()).toBe('page=2');
  });

  it('encodes query values', async () => {
    const { calls } = mockApi(route('GET', '/vocabularies', ok([])));

    await apiRequest('/vocabularies', { query: { q: 'look after & co' } });

    expect(calls[0]?.query.get('q')).toBe('look after & co');
  });

  it('sends JSON bodies with the method', async () => {
    const { calls, fetchMock } = mockApi(
      route('POST', '/vocabularies', { status: 201, body: { data: {} } }),
    );

    await apiRequest('/vocabularies', { method: 'POST', body: { word: 'apple' } });

    expect(calls[0]).toMatchObject({ method: 'POST', body: { word: 'apple' } });
    const headers = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(headers['Content-Type']).toBe('application/json');
  });

  it('resolves 204 No Content without a body', async () => {
    mockApi(route('DELETE', '/vocabularies/1', { status: 204 }));

    await expect(apiRequest('/vocabularies/1', { method: 'DELETE' })).resolves.toEqual({
      data: undefined,
    });
  });

  it('turns an error envelope into ApiError(kind api) with code, status and details', async () => {
    mockApi(route('GET', '/vocabularies/1', apiError(404, 'VOCABULARY_NOT_FOUND', { id: '1' })));

    const error = await apiRequest('/vocabularies/1').catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      kind: 'api',
      status: 404,
      code: 'VOCABULARY_NOT_FOUND',
      details: { id: '1' },
    });
  });

  it('turns a failed connection into ApiError(kind network)', async () => {
    mockApi(() => 'network-error');

    await expect(apiRequest('/health')).rejects.toMatchObject({ kind: 'network' });
  });

  it('rejects a 2xx response that is not our envelope', async () => {
    mockApi(route('GET', '/health', { body: { hello: 'world' } }));

    await expect(apiRequest('/health')).rejects.toMatchObject({ kind: 'invalid-response' });
  });

  it('exposes validation issues from VALIDATION_FAILED', async () => {
    const issues = [{ location: 'body', path: 'word', code: 'too_big', params: { maximum: 100 } }];
    mockApi(route('POST', '/vocabularies', apiError(400, 'VALIDATION_FAILED', { issues })));

    const error: unknown = await apiRequest('/vocabularies', { method: 'POST', body: {} }).catch(
      (thrown: unknown) => thrown,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).issues).toEqual(issues);
  });
});

describe('multipart uploads', () => {
  it('go through XMLHttpRequest with the cookie, letting the networking layer set the boundary', async () => {
    const { calls, fetchMock } = mockApi(route('PUT', '/vocabularies/1/image', ok({ id: '1' })));
    const form = new FormData();
    form.append('image', 'x');

    await expect(
      apiRequest('/vocabularies/1/image', { method: 'PUT', body: form }),
    ).resolves.toEqual({ data: { id: '1' } });

    // On a device Expo's fetch rejects React Native file parts, so fetch must not be used.
    expect(fetchMock).not.toHaveBeenCalled();
    expect(calls[0]).toMatchObject({ transport: 'xhr', form, credentials: 'include' });
    expect(calls[0]?.headers).toEqual({ Accept: 'application/json' });
  });

  it('turn an error envelope into ApiError(kind api)', async () => {
    mockApi(route('POST', '/backup/import', apiError(400, 'INVALID_BACKUP')));

    await expect(
      apiRequest('/backup/import', { method: 'POST', body: new FormData() }),
    ).rejects.toMatchObject({ kind: 'api', status: 400, code: 'INVALID_BACKUP' });
  });

  it('turn a failed connection into ApiError(kind network)', async () => {
    mockApi(() => 'network-error');

    const error = await apiRequest('/backup/import', {
      method: 'POST',
      body: new FormData(),
    }).catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: 'network' });
  });

  it('report a 401 as an ended session', async () => {
    mockApi(route('PUT', '/vocabularies/1/image', apiError(401, 'UNAUTHENTICATED')));
    const handler = jest.fn();
    setUnauthorizedHandler(handler);

    await expect(
      apiRequest('/vocabularies/1/image', { method: 'PUT', body: new FormData() }),
    ).rejects.toMatchObject({ status: 401 });
    setUnauthorizedHandler(null);

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('re-throw a cancellation unchanged', async () => {
    mockApi(() => 'hang');
    const controller = new AbortController();

    const result = apiRequest('/backup/import', {
      method: 'POST',
      body: new FormData(),
      signal: controller.signal,
    }).catch((thrown: unknown) => thrown);
    controller.abort();

    const error = await result;
    expect(error).not.toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ name: 'AbortError' });
  });

  it('do not start when already cancelled', async () => {
    const { calls } = mockApi(route('PUT', '/vocabularies/1/image', ok({})));
    const controller = new AbortController();
    controller.abort();

    await expect(
      apiRequest('/vocabularies/1/image', {
        method: 'PUT',
        body: new FormData(),
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(calls).toHaveLength(0);
  });
});

describe('request timeout', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('fails a request the server never answers as ApiError(kind network)', async () => {
    mockApi(() => 'hang');

    const result = apiRequest('/health').catch((thrown: unknown) => thrown);
    await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);

    const error = await result;
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: 'network' });
  });

  it('waits the full time before giving up', async () => {
    mockApi(() => 'hang');
    const settled = jest.fn();

    void apiRequest('/health').then(settled, settled);
    await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 1);

    expect(settled).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    expect(settled).toHaveBeenCalledTimes(1);
  });

  it('leaves no timer behind once the response arrives', async () => {
    mockApi();

    await apiRequest('/health');

    expect(jest.getTimerCount()).toBe(0);
  });

  it('still lets the caller cancel, and re-throws that cancellation unchanged', async () => {
    mockApi(() => 'hang');
    const controller = new AbortController();

    const result = apiRequest('/health', { signal: controller.signal }).catch(
      (thrown: unknown) => thrown,
    );
    controller.abort();

    const error = await result;
    expect(error).not.toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ name: 'AbortError' });
    expect(jest.getTimerCount()).toBe(0);
  });

  it('honours a signal that was cancelled before the request started', async () => {
    mockApi(() => 'hang');
    const controller = new AbortController();
    controller.abort();

    await expect(apiRequest('/health', { signal: controller.signal })).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(jest.getTimerCount()).toBe(0);
  });

  it('does not apply to uploads or the backup export', async () => {
    mockApi(() => 'hang');
    const settled = jest.fn();

    void apiRequest('/backup/import', { method: 'POST', body: new FormData() }).then(
      settled,
      settled,
    );
    void apiDownloadText('/backup/export').then(settled, settled);
    await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS * 2);

    expect(settled).not.toHaveBeenCalled();
  });
});

describe('apiDownloadText', () => {
  it('returns the file body, the file name from Content-Disposition and the headers', async () => {
    mockApi(
      route('GET', '/backup/export', {
        body: { version: 1 },
        headers: {
          'Content-Disposition': 'attachment; filename="backup-1.json"',
          'X-Backup-Record-Count': '7',
        },
      }),
    );

    const file = await apiDownloadText('/backup/export');

    expect(file.fileName).toBe('backup-1.json');
    expect(file.headers.get('X-Backup-Record-Count')).toBe('7');
    expect(JSON.parse(file.text)).toEqual({ version: 1 });
  });

  it('has no file name when the server sends none', async () => {
    mockApi(route('GET', '/backup/export', { body: {} }));

    expect((await apiDownloadText('/backup/export')).fileName).toBeUndefined();
  });

  it('turns an error envelope into an ApiError, like apiRequest', async () => {
    mockApi(route('GET', '/backup/export', apiError(503, 'DATABASE_UNAVAILABLE')));

    await expect(apiDownloadText('/backup/export')).rejects.toMatchObject({
      kind: 'api',
      status: 503,
      code: 'DATABASE_UNAVAILABLE',
    });
  });

  it('reports an unreachable backend as a network ApiError', async () => {
    mockApi(() => 'network-error');

    const error = await apiDownloadText('/backup/export').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: 'network' });
  });
});

describe('session handling', () => {
  it('sends the session cookie with every request, uploads and downloads included', async () => {
    const { calls } = mockApi(
      route('GET', '/vocabularies', ok([])),
      route('PUT', '/vocabularies/1/image', ok({})),
      route('GET', '/backup/export', ok({})),
    );

    await apiRequest('/vocabularies');
    await apiRequest('/vocabularies/1/image', { method: 'PUT', body: new FormData() });
    await apiDownloadText('/backup/export').catch(() => undefined);

    expect(calls.map((call) => call.credentials)).toEqual(['include', 'include', 'include']);
  });

  it('tells the app when a protected request answers 401, and still throws the ApiError', async () => {
    mockApi(route('GET', '/settings', apiError(401, 'UNAUTHENTICATED')));
    const handler = jest.fn();
    setUnauthorizedHandler(handler);

    await expect(apiRequest('/settings')).rejects.toMatchObject({ status: 401 });
    setUnauthorizedHandler(null);

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('does not treat a 401 from the auth endpoints as an ended session', async () => {
    mockApi(
      route('POST', '/auth/login', apiError(401, 'INVALID_CREDENTIALS')),
      route('GET', '/auth/me', apiError(401, 'UNAUTHENTICATED')),
    );
    const handler = jest.fn();
    setUnauthorizedHandler(handler);

    await expect(apiRequest('/auth/login', { method: 'POST', body: {} })).rejects.toBeInstanceOf(
      ApiError,
    );
    await expect(apiRequest('/auth/me')).rejects.toBeInstanceOf(ApiError);
    setUnauthorizedHandler(null);

    expect(handler).not.toHaveBeenCalled();
  });

  it('does not call the handler for other errors', async () => {
    mockApi(route('GET', '/settings', apiError(403, 'ORIGIN_NOT_ALLOWED')));
    const handler = jest.fn();
    setUnauthorizedHandler(handler);

    await expect(apiRequest('/settings')).rejects.toBeInstanceOf(ApiError);
    setUnauthorizedHandler(null);

    expect(handler).not.toHaveBeenCalled();
  });
});
