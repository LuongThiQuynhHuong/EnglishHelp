/* eslint-disable @typescript-eslint/no-unnecessary-type-parameters --
   Refine's DataProvider methods are generic over TData, so the implementations must be too. */
import type { BaseRecord, CrudFilter, CrudSort, DataProvider, HttpError } from '@refinedev/core';

import { DEFAULT_PAGE_SIZE, VOCABULARY_RESOURCE } from '@/config/constants.ts';
import { env } from '@/config/env.ts';
import { ApiError } from '@/shared/api/ApiError.ts';
import { getErrorMessage, getFieldErrors } from '@/shared/api/errorMessages.ts';
import { apiRequest } from '@/shared/api/httpClient.ts';

/** Refine resource name → API path. Only real CRUD resources belong here. */
const RESOURCE_PATHS: Record<string, string> = {
  [VOCABULARY_RESOURCE]: '/vocabularies',
};

/**
 * Custom Refine data provider for our REST API (Backend/AI/Rules/api.md).
 *
 * Why custom: Refine's simple-rest provider expects json-server conventions (`_start`,
 * `x-total-count`). Ours uses `page`/`pageSize`/`sortBy`/`sortOrder`/`q` and a `{ data, meta }`
 * envelope, which stays clean for future non-Refine clients.
 *
 * Errors become Refine `HttpError`s whose `message` is already translated (Refine shows it in
 * notifications as-is) and whose `errors` map backend field issues onto form fields (Refine's
 * antd `useForm` applies them automatically). This is the one place where translation happens
 * at the data layer, because Refine renders these values directly.
 */
export function createDataProvider(): DataProvider {
  return {
    getApiUrl: () => env.VITE_API_BASE_URL,

    getList: async <TData extends BaseRecord = BaseRecord>({
      resource,
      pagination,
      sorters,
      filters,
    }: Parameters<DataProvider['getList']>[0]) => {
      // Resolve the path OUTSIDE toRefineErrors: an unknown resource is a programming error and
      // must fail loudly, not be shown to the user as "Something went wrong".
      const path = resourcePath(resource);
      const response = await toRefineErrors(() =>
        apiRequest<TData[]>(path, {
          query: {
            page: pagination?.currentPage ?? 1,
            pageSize: pagination?.pageSize ?? DEFAULT_PAGE_SIZE,
            ...toSortQuery(sorters),
            q: toSearchTerm(filters),
          },
        }),
      );
      const total = response.meta?.total;
      return {
        data: response.data,
        total: typeof total === 'number' ? total : response.data.length,
      };
    },

    getOne: async <TData extends BaseRecord = BaseRecord>({
      resource,
      id,
    }: Parameters<DataProvider['getOne']>[0]) => {
      const path = itemPath(resource, id);
      const response = await toRefineErrors(() => apiRequest<TData>(path));
      return { data: response.data };
    },

    create: async <TData extends BaseRecord = BaseRecord>({
      resource,
      variables,
    }: Parameters<DataProvider['create']>[0]) => {
      const path = resourcePath(resource);
      const response = await toRefineErrors(() =>
        apiRequest<TData>(path, { method: 'POST', body: variables }),
      );
      return { data: response.data };
    },

    update: async <TData extends BaseRecord = BaseRecord>({
      resource,
      id,
      variables,
    }: Parameters<DataProvider['update']>[0]) => {
      const path = itemPath(resource, id);
      const response = await toRefineErrors(() =>
        apiRequest<TData>(path, { method: 'PATCH', body: variables }),
      );
      return { data: response.data };
    },

    deleteOne: async <TData extends BaseRecord = BaseRecord>({
      resource,
      id,
    }: Parameters<DataProvider['deleteOne']>[0]) => {
      const path = itemPath(resource, id);
      await toRefineErrors(() => apiRequest(path, { method: 'DELETE' }));
      // The API answers 204 No Content; Refine only needs the id back.
      return { data: { id } as TData };
    },
  };
}

function resourcePath(resource: string): string {
  const path = RESOURCE_PATHS[resource];
  if (path === undefined) {
    throw new Error(`No API path configured for Refine resource "${resource}"`);
  }
  return path;
}

function itemPath(resource: string, id: string | number): string {
  return `${resourcePath(resource)}/${encodeURIComponent(String(id))}`;
}

/** Our API sorts by one field; Refine may send several, so the first one wins. */
function toSortQuery(sorters: CrudSort[] | undefined): { sortBy?: string; sortOrder?: string } {
  const [first] = sorters ?? [];
  return first === undefined ? {} : { sortBy: first.field, sortOrder: first.order };
}

/** The free-text search is a `{ field: 'q', operator: 'contains' }` filter. */
function toSearchTerm(filters: CrudFilter[] | undefined): string | undefined {
  for (const filter of filters ?? []) {
    if ('field' in filter && filter.field === 'q' && typeof filter.value === 'string') {
      return filter.value;
    }
  }
  return undefined;
}

/** Runs a request and converts any failure into a Refine HttpError. */
async function toRefineErrors<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    throw toHttpError(error);
  }
}

/**
 * A Refine `HttpError` that is also a real `Error` (stack trace, `instanceof`, safe to throw).
 * `statusCode` is 0 when the backend could not be reached at all.
 */
export class DataProviderError extends Error implements HttpError {
  readonly statusCode: number;
  readonly errors: Record<string, string[]> | undefined;
  /** The original failure (usually an ApiError), for code that needs the backend error code. */
  readonly apiError: unknown;

  constructor(error: unknown) {
    super(getErrorMessage(error), { cause: error });
    this.name = 'DataProviderError';
    const fieldErrors = getFieldErrors(error);
    this.statusCode = error instanceof ApiError ? (error.status ?? 0) : 0;
    this.errors = Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined;
    this.apiError = error;
  }
}

export function toHttpError(error: unknown): DataProviderError {
  return new DataProviderError(error);
}
