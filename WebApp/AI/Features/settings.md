# Feature: Settings Page

**Status:** Route and page shell done (Phase 2, shows `ComingSoon`); content planned for Phase 8 · API: [Backend settings](../../../Backend/AI/Features/settings.md) · Import/export section: [import-export.md](import-export.md)

## Sections
| Section | Controls | Behavior |
|---|---|---|
| Language | Select: English / Tiếng Việt (each language shown in its own name) | `PATCH /settings { language }` → on success switch i18next + antd + dayjs locale and update the startup hint. On failure keep the old language and show an error |
| Review | Group size (number, 5–200, default 30) | Validated client-side, saved with `PATCH /settings`. A success notification mentions that groups are recalculated |
| Backup | Export / Import | See [import-export.md](import-export.md) |

- Settings load through a `useSettings` hook. Until they load, the language is the startup hint ([i18n.md](../Rules/i18n.md#language-source-of-truth)).
- There is no local-only setting: everything persists through the backend.

## Tests
Language change calls the API and switches the UI language; group-size validation messages; error keeps the previous value.
