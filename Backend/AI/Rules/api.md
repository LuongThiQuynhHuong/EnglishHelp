# REST API Conventions

Base path: **`/api/v1`**. JSON only, except multipart uploads (images, import file) and the export download. Endpoint-level contracts live in the feature docs and are summarized at the end of this file.

## Response envelope
```jsonc
// success
{ "data": { /* resource or result */ }, "meta": { /* optional: pagination etc. */ } }

// error
{ "error": { "code": "VALIDATION_FAILED", "message": "Developer-facing English text", "details": { /* optional */ } } }
```
- `code` is stable and documented. **Clients translate the code.** `message` is for logs and developers only.
- Validation errors list **every** problem at once:
  `details.issues = [{ "location": "body", "path": "word", "code": "too_big", "params": { "maximum": 100, "inclusive": true, "origin": "string" } }]`
  - `location`: `params` | `query` | `body`
  - `path`: dotted field path (`""` when the whole part has the wrong type)
  - `code`: Zod 4 issue code (`invalid_type`, `too_small`, `too_big`, `invalid_format`, `invalid_value`, `unrecognized_keys`, `custom`)
  - `params`: optional values for message interpolation (`expected`, `minimum`, `maximum`, `inclusive`, `origin`, `format`, `values`, `keys`, `divisor`)

## Status codes
| Status | When |
|---|---|
| 200 | Successful read/update; a replayed (duplicate) review submission |
| 201 | Resource created; first-time review submission |
| 204 | Successful delete (no body) |
| 400 | `VALIDATION_FAILED` and other request-level rule violations |
| 404 | Resource or route not found |
| 409 | State conflict that the client must resolve |
| 413 | Body or file too large |
| 415 | Unsupported media type (upload) |
| 422 | Well-formed request rejected by a business rule (e.g. quantity exceeds available words) |
| 500 | Unexpected error (`INTERNAL_ERROR`) |
| 503 | Database unavailable (`DATABASE_UNAVAILABLE`, `/health`) |

## Error codes (initial set; add new ones to `shared/errors/errorCodes.ts` **and** here)
| Code | Status | Meaning |
|---|---|---|
| `VALIDATION_FAILED` | 400 | Params/query/body failed schema validation (`details.issues`) |
| `MALFORMED_JSON` | 400 | Request body is not parseable JSON |
| `ROUTE_NOT_FOUND` | 404 | Unknown endpoint |
| `VOCABULARY_NOT_FOUND` | 404 | No vocabulary with that ID |
| `IMAGE_NOT_FOUND` | 404 | No stored image for that key / vocabulary |
| `IMAGE_INVALID_TYPE` | 415 | Not JPEG/PNG/WebP/GIF by MIME, extension **and** file signature |
| `IMAGE_TOO_LARGE` | 413 | Exceeds `IMAGE_MAX_BYTES` |
| `PAYLOAD_TOO_LARGE` | 413 | JSON body or import file over its limit |
| `REVIEW_NO_WORDS_AVAILABLE` | 422 | The selected mode has no eligible words |
| `REVIEW_QUANTITY_EXCEEDS_AVAILABLE` | 422 | Requested quantity > eligible words (`details.available`) |
| `REVIEW_GROUP_NOT_FOUND` | 422 | Group index out of range (`details.groupCount`) |
| `IMPORT_MALFORMED_JSON` | 400 | The import file is not parseable JSON |
| `IMPORT_UNSUPPORTED_VERSION` | 400 | The `version` field is not supported |
| `IMPORT_INVALID_STRUCTURE` | 400 | Top-level shape is wrong (e.g. `vocabularies` missing) |
| `DATABASE_UNAVAILABLE` | 503 | PostgreSQL cannot be reached |
| `INTERNAL_ERROR` | 500 | Anything unexpected (details logged, not returned) |

## Conventions
- **Resource names:** plural nouns (`/vocabularies`). Actions that are not CRUD are sub-resources (`/review/selections`, `/review/submissions`, `/backup/import`).
- **IDs:** UUID strings, validated with `z.uuid()` in params.
- **Dates:** ISO-8601 UTC strings (`2026-12-01T09:30:00.000Z`).
- **Pagination:** `?page=1&pageSize=20` (1-based; `pageSize` max 100) → `meta: { page, pageSize, total }`.
- **Sorting:** `?sortBy=<field>&sortOrder=asc|desc` with a per-endpoint allowlist. Results always add `id` as the final tie-breaker so ordering is deterministic.
- **Partial update:** `PATCH` with only the changed fields.
- **Images in payloads:** `image` is an absolute URL built from the request origin (`<protocol>://<host>/api/v1/images/<key>`), or `null`. The storage key itself is internal.
- **Versioning:** breaking changes go to `/api/v2`. Additive fields are allowed within v1.
- **Body limits:** JSON 1 MB by default; import file and image limits come from env (see [security.md](security.md)).

## Endpoint summary
| Method & path | Purpose | Contract |
|---|---|---|
| `GET /health` | Liveness + DB check (`200` / `503`) | below |
| `GET /vocabularies` | List + search + paginate | [vocabulary](../Features/vocabulary.md) |
| `POST /vocabularies` | Create | [vocabulary](../Features/vocabulary.md) |
| `GET /vocabularies/:id` | Detail | [vocabulary](../Features/vocabulary.md) |
| `PATCH /vocabularies/:id` | Update text fields | [vocabulary](../Features/vocabulary.md) |
| `DELETE /vocabularies/:id` | Delete (and its image) | [vocabulary](../Features/vocabulary.md) |
| `PUT /vocabularies/:id/image` | Upload/replace image (multipart `image`) | [images](../Features/images.md) |
| `DELETE /vocabularies/:id/image` | Remove image | [images](../Features/images.md) |
| `GET /images/:key` | Serve stored image | [images](../Features/images.md) |
| `GET /review/options` ✅ | Group list + eligible counts per mode | [review](../Features/review.md) |
| `POST /review/selections` ✅ | Select words for a session (no English word) | [review](../Features/review.md) |
| `POST /review/submissions` ✅ | Score + persist statistics (idempotent) | [review](../Features/review.md) |
| `GET /statistics/overview` ✅ | Home dashboard numbers and lists | [statistics](../Features/statistics.md) |
| `GET /settings`, `PATCH /settings` ✅ | Language and review group size | [settings](../Features/settings.md) |
| `GET /backup/export` ✅ | Download versioned JSON backup | [backup](../Features/backup.md) |
| `POST /backup/import` ✅ | Upload JSON backup (multipart `file`) | [backup](../Features/backup.md) |

### `GET /health` ✅ implemented
- `200 { "data": { "status": "ok", "database": "up", "time": "<ISO>" } }`
- `503 { "error": { "code": "DATABASE_UNAVAILABLE", "message": "…", "details": { "status": "unavailable", "database": "down", "time": "<ISO>" } } }`

It runs `SELECT 1` with a 2-second timeout (`HEALTH_DB_TIMEOUT_MS`), so it always answers quickly. The WebApp's startup gate calls it.

## Cross-cutting behavior (every endpoint)
- **Request ids:** every response has an `X-Request-Id` header (UUID), which also appears in the server log line.
- **Unknown route:** `404 ROUTE_NOT_FOUND`.
- **Bad JSON:** `400 MALFORMED_JSON`. **Body over 1 MB:** `413 PAYLOAD_TOO_LARGE`.
- **CORS:** allowed origins get `Access-Control-Allow-Origin`; preflights (`OPTIONS`) answer `204` for `GET, POST, PATCH, PUT, DELETE`. `Content-Disposition` and `X-Backup-Record-Count` are exposed, so the WebApp can read the backup file name and word count.
- These are verified by `tests/integration/http.int.test.ts`.
