# Feature: Settings Page

**Status:** ✅ Implemented (Phase 8) · API: [Backend settings](../../../Backend/AI/Features/settings.md) · Import/export section: [import-export.md](import-export.md)

## Sections
| Section | Controls | Behavior |
|---|---|---|
| Language | Select: English / Vietnamese (each with its flag, `LanguageOption`; names come from `common.languages.*` in the current UI language: "English / Vietnamese", or "Tiếng Anh / Tiếng Việt") | `PATCH /settings { language }` → on success the cached settings are replaced and `SettingsLanguageSync` switches i18next (which updates antd, dayjs, `<html lang>` and the startup hint). On failure: error notification, old language kept |
| Review | Group size (number, 5–200, default 30) | Validated client-side (`zodRule`, same `validation.*` messages), saved with **Save** → `PATCH /settings`. A success notification mentions that groups are recalculated; review options are invalidated |
| Backup | Export / Import | See [import-export.md](import-export.md) |
| Account | "Signed in as `<email>`" and **Log out** (`components/AccountCard.tsx`, the last card) | Email from `useGetIdentity` (`GET /auth/me`); Log out runs Refine's `useLogout`. Behavior and the menu's Log out item: [auth.md](auth.md) |

- Settings load through `hooks/useSettings.ts` (`useSettings`, `useUpdateSettings`). `app/SettingsLanguageSync.tsx` (inside `BackendStatusGate`) uses the same query, so the stored language applies on every page at startup. Until it loads, the language is the startup hint ([i18n.md](../Rules/i18n.md#language-source-of-truth)).
- Settings belong to the signed-in account (a new account starts with the defaults). `GET /settings` needs a session, so `SettingsLanguageSync` runs only inside the signed-in area; on the login and register pages the language is the startup hint plus a small switch ([i18n.md](../Rules/i18n.md#language-source-of-truth)).
- There is no local-only setting: everything persists through the backend.

## Tests
`pages/SettingsPage.test.tsx`: the language change is saved, then the UI (and `<html lang>`) switches; a failed save keeps English; the stored language applies at startup on another page; group size 4 → "Must be at least 5." with no request; a valid size is saved with a confirmation; the Account card shows the signed-in email and its Log out button (`features/auth/pages/AuthFlow.test.tsx`). Backup tests: see [import-export.md](import-export.md#tests).
