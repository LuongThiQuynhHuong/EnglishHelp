# The big picture: one request, every layer

Most of the architecture is visible when you follow **one action**: saving a new word.

```text
BROWSER (WebApp)
 1. VocabularyForm            antd Form; zodRule() checks fields instantly
 2. useForm (Refine)          calls dataProvider.create(...)
 3. dataProvider.create       turns Refine's call into our REST call
 4. apiRequest (httpClient)   fetch POST /api/v1/vocabularies  { word, vietnameseMeaning, englishMeaning }
                    │
                    ▼  HTTP + JSON
SERVER (Backend)
 5. app.ts middleware         helmet → cors → pino-http (request id + log) → express.json
    + originCheck, then requireAuth: who is this? (session cookie → user id)   [Phase 10]
 6. vocabulary.routes.ts      POST /  → controller.create   (the user id travels down to the repository)
 7. withValidation + Zod      trims and checks the body; on failure → 400 VALIDATION_FAILED
 8. vocabulary.service.ts     business rules (thin for CRUD)
 9. vocabulary.repository.ts  prisma.vocabulary.create(...)   ← the ONLY layer that talks to the DB
                    │
                    ▼  SQL
DATABASE (PostgreSQL)
10. vocabularies table        UUIDv7 id, counters = 0, CHECK constraints protect statistics
                    │
                    ▼  back up the chain
11. vocabulary.mapper.ts      DB row → API shape (dates as ISO strings, image as URL)
12. sendData(res, …, 201)     { "data": { ...the new word } }
13. Refine                    shows "“apple” was added." and redirects to /vocabulary/:id
```

**When something fails**, the path is just as deliberate. A validation error becomes an `AppError`, then `errorHandler` sends `{ error: { code, details } }`. In the browser, `apiRequest` turns that into an `ApiError`, the data provider turns it into a translated `DataProviderError`, and Refine shows the message under the right form field.

👉 **Do this first:** open the browser DevTools → Network tab, add a word, and look at the request and response. Then find the matching log line (with the same `X-Request-Id`) in the backend terminal.

---

← [Index](README.md) · [Index](README.md) · [Phase 1 — Project structure and dependencies](phase-01-project-structure.md) →
