import { describe, expect, it } from 'vitest';

import { apiError, mockApi, ok, route } from '@/test/mockApi.ts';

import { createDataProvider } from './dataProvider.ts';

const provider = createDataProvider();
const resource = 'vocabularies';

describe('data provider', () => {
  it('getList maps Refine pagination, first sorter and the q filter to API query params', async () => {
    const { calls } = mockApi(route('GET', '/vocabularies', ok([{ id: 'a' }], { total: 41 })));

    const result = await provider.getList({
      resource,
      pagination: { currentPage: 3, pageSize: 20 },
      sorters: [
        { field: 'word', order: 'asc' },
        { field: 'createdAt', order: 'desc' },
      ],
      filters: [{ field: 'q', operator: 'contains', value: 'bank' }],
    });

    expect(Object.fromEntries(calls[0]?.query ?? [])).toEqual({
      page: '3',
      pageSize: '20',
      sortBy: 'word',
      sortOrder: 'asc',
      q: 'bank',
    });
    expect(result).toEqual({ data: [{ id: 'a' }], total: 41 });
  });

  it('getList uses defaults when Refine sends no pagination', async () => {
    const { calls } = mockApi(route('GET', '/vocabularies', ok([], { total: 0 })));

    await provider.getList({ resource });

    expect(calls[0]?.query.toString()).toBe('page=1&pageSize=20');
  });

  it('getOne, create, update and deleteOne call the matching REST endpoints', async () => {
    const { calls } = mockApi(
      route('GET', '/vocabularies/id-1', ok({ id: 'id-1' })),
      route('POST', '/vocabularies', { status: 201, body: { data: { id: 'new' } } }),
      route('PATCH', '/vocabularies/id-1', ok({ id: 'id-1', word: 'pear' })),
      route('DELETE', '/vocabularies/id-1', { status: 204 }),
    );

    await expect(provider.getOne({ resource, id: 'id-1' })).resolves.toEqual({
      data: { id: 'id-1' },
    });
    await expect(provider.create({ resource, variables: { word: 'x' } })).resolves.toEqual({
      data: { id: 'new' },
    });
    await expect(
      provider.update({ resource, id: 'id-1', variables: { word: 'pear' } }),
    ).resolves.toEqual({
      data: { id: 'id-1', word: 'pear' },
    });
    await expect(provider.deleteOne({ resource, id: 'id-1' })).resolves.toEqual({
      data: { id: 'id-1' },
    });

    expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
      'GET /vocabularies/id-1',
      'POST /vocabularies',
      'PATCH /vocabularies/id-1',
      'DELETE /vocabularies/id-1',
    ]);
    expect(calls[2]?.body).toEqual({ word: 'pear' });
  });

  it('throws a Refine HttpError with a translated message and field errors', async () => {
    mockApi(
      route(
        'POST',
        '/vocabularies',
        apiError(400, 'VALIDATION_FAILED', {
          issues: [
            {
              location: 'body',
              path: 'word',
              code: 'invalid_type',
              params: { expected: 'string' },
            },
          ],
        }),
      ),
    );

    await expect(provider.create({ resource, variables: {} })).rejects.toMatchObject({
      statusCode: 400,
      message: 'Some fields are not valid. Please check the form.',
      errors: { word: ['This field is required.'] },
    });
  });

  it('reports an unreachable backend with statusCode 0', async () => {
    mockApi(() => 'network-error');

    await expect(provider.getOne({ resource, id: 'x' })).rejects.toMatchObject({
      statusCode: 0,
      message: expect.stringMatching(/Cannot reach/) as unknown,
    });
  });

  it('refuses resources without an API path', async () => {
    await expect(provider.getList({ resource: 'review' })).rejects.toThrow(/No API path/);
  });
});
