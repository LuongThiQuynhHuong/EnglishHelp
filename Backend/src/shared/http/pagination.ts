import { z } from 'zod';

import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '../../config/constants.js';

/** `?page=1&pageSize=20` (1-based). Query values arrive as strings, hence `coerce`. */
export const paginationQueryShape = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
};

export interface PageRequest {
  page: number;
  pageSize: number;
}

export interface PageMeta extends PageRequest {
  total: number;
}

/** Translates a 1-based page into Prisma's `skip`/`take`. */
export function toSkipTake({ page, pageSize }: PageRequest): { skip: number; take: number } {
  return { skip: (page - 1) * pageSize, take: pageSize };
}
