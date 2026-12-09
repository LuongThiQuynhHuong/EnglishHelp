# Feature: Settings

**Status:** ✅ Done (Phase 16, 2026-12-09). Same sections as the [WebApp settings](../../../WebApp/AI/Features/settings.md); API: [Backend settings.md](../../../Backend/AI/Features/settings.md).

## Screen (`features/settings/screens/SettingsScreen.tsx`, tab `/settings`)
| Card | Behavior |
|---|---|
| `LanguageCard` | English / Vietnamese. Saved first (`PATCH /settings`); the app switches only when the save succeeded. A failure keeps the language and shows a snackbar |
| `ReviewSettingsCard` | Group size, a whole number from `REVIEW_GROUP_SIZE.min` to `.max` (5–200), checked before sending (empty → required, not digits → invalid, out of range → min/max message). Saving refreshes the review groups |
| `BackupCard` | Export and import ([import-export.md](import-export.md)) |
| `AccountCard` | "Signed in as" email and **Log out** |

## Tests
`src/test/journeys/settings.test.tsx`: language saved then applied; language failure keeps English; group size saved; four invalid sizes refused without a request; export, import and their failures.
