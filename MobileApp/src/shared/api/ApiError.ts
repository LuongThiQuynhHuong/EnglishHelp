/**
 * Why a request failed:
 * - `network`: the API could not be reached at all (backend stopped, wrong URL, CORS block).
 * - `api`: the API answered with an error envelope (`code` tells what happened).
 * - `invalid-response`: the API answered with something that is not our envelope.
 */
export type ApiErrorKind = 'network' | 'api' | 'invalid-response';

/** One entry of `error.details.issues` (Backend/AI/Rules/api.md). */
export interface ApiValidationIssue {
  location: 'params' | 'query' | 'body';
  path: string;
  code: string;
  params?: Record<string, unknown>;
}

interface ApiErrorInit {
  kind: ApiErrorKind;
  message: string;
  status?: number;
  code?: string;
  details?: Record<string, unknown>;
  cause?: unknown;
}

/** The only error type thrown by `httpClient`. UI code maps it to translated text. */
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | undefined;
  readonly code: string | undefined;
  readonly details: Record<string, unknown> | undefined;

  constructor({ kind, message, status, code, details, cause }: ApiErrorInit) {
    super(message, { cause });
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** Field-level validation problems, when the API returned VALIDATION_FAILED. */
  get issues(): ApiValidationIssue[] {
    const issues = this.details?.issues;
    return Array.isArray(issues) ? (issues as ApiValidationIssue[]) : [];
  }
}
