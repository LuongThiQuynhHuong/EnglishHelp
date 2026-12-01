# Feature: Vocabulary (list, create, edit, detail)

**Status:** ✅ Implemented (Phase 4) without images and dictionary links, which come in Phase 5 · API and rules: [Backend vocabulary](../../../Backend/AI/Features/vocabulary.md), [Backend images](../../../Backend/AI/Features/images.md)

Code: `src/features/vocabulary/` (pages, `components/VocabularyForm.tsx`, `hooks/useVocabularyNotifications.ts`, `vocabularySchema.ts`, `types.ts`). Refine resource `vocabularies` (`src/app/resources.tsx`) with routes from `VOCABULARY_ROUTES` (`src/config/constants.ts`).

## Pages
| Route | Page | Content |
|---|---|---|
| `/vocabulary` | List | Refine antd `useTable`: server-side pagination (20/page) and sorting by word / mistakes / date added (default newest first). Table state is synced to the URL. Columns: word (link) + `NewBadge`, Vietnamese meaning, correct / incorrect (≥ sm), date added (≥ md). "Add word" button. Empty state with "Add your first word". `ErrorState` with Retry |
| `/vocabulary/create` | Create | `VocabularyForm` via Refine antd `useForm` (`action: 'create'`, `redirect: 'show'`) |
| `/vocabulary/:id/edit` | Edit | Same form, prefilled (`action: 'edit'`); saves with PATCH and redirects to the detail page. Skeleton while loading; `ErrorState` on failure |
| `/vocabulary/:id` | Detail | Word as the page title, meanings, date added, statistics card (times reviewed, correct, incorrect, last reviewed or "Never") with `NewBadge`. Actions: **Edit**, **Delete** (`ConfirmDelete`). Back link to the list |

Searching is on the [Search page](search.md); the list is for browsing and sorting.

## Form rules
- `vocabularyFormSchema` mirrors the backend: `word` ≤ 100, `vietnameseMeaning` ≤ 500, `englishMeaning` ≤ 1000, all required and trimmed. It is applied per field with `zodRule()` (`src/shared/forms/zodRule.ts`), so messages are the shared `validation.*` translations.
- Inputs set `maxLength` + `showCount`, so users cannot exceed the limits by typing.
- Backend `VALIDATION_FAILED` issues appear under the matching field automatically. The data provider puts translated `errors` on the Refine `HttpError`, and Refine's antd `useForm` applies them.
- Counters are never editable.
- Unsaved changes trigger Refine's `warnWhenUnsavedChanges`.
- *(Phase 5)* An image picker with local preview. Create = POST, then `PUT …/image`; if the image fails, the word stays saved and the user can retry from the edit page.

## Notifications
`useVocabularyNotifications` names the word ("“apple” was added / saved / deleted"). Error toasts use the data provider's translated message. Pages that show an `ErrorState` set `errorNotification: false` to avoid a duplicate toast.

## Delete
`ConfirmDelete` (Popconfirm) shows "Delete “word”?" and explains that statistics are deleted too. The DELETE request is sent only after confirmation. On success: a notification, then navigation to the list. Refine invalidates the list queries.

## New badge
`isNewWord(word)` (`src/shared/utils/isNewWord.ts`) = `reviewCount === 0` → `NewBadge` in the list, detail and search results (review session in Phase 7).

## Tests (`pages/VocabularyPages.test.tsx`, full app with a fake API)
- List: rows + New badge + query params; empty state leading to create; error + Retry recovery.
- Create: empty submit shows 3 "required" errors with no request; successful create opens the detail page with the exact POST body; backend field error shown under the field.
- Detail: statistics; New + "Never"; delete only after confirmation, then back to the list; 404 message.
- Edit: loads values, PATCHes, redirects to detail.
