# Feature: Vocabulary (list, create, edit, detail)

**Status:** ✅ Implemented (Phase 4; images and dictionary links Phase 5) · API and rules: [Backend vocabulary](../../../Backend/AI/Features/vocabulary.md), [Backend images](../../../Backend/AI/Features/images.md)

Code: `src/features/vocabulary/` (pages, `components/VocabularyForm.tsx`, `hooks/useVocabularyNotifications.ts`, `vocabularySchema.ts`, `types.ts`). Refine resource `vocabularies` (`src/app/resources.tsx`) with routes from `VOCABULARY_ROUTES` (`src/config/constants.ts`).

## Pages
| Route | Page | Content |
|---|---|---|
| `/vocabulary` | List | Refine antd `useTable`: server-side pagination (20/page) and sorting by word / mistakes / date added (default newest first). Table state is synced to the URL. Columns: word (link) + `NewBadge` with the IPA under it, word class tag (≥ sm), Vietnamese meaning, correct / incorrect (≥ sm), date added (≥ md). "Add word" button. Empty state with "Add your first word". `ErrorState` with Retry |
| `/vocabulary/create` | Create | `VocabularyForm` + image picker via Refine antd `useForm` (`action: 'create'`, `redirect: false`, then `useFinishVocabularySave`) |
| `/vocabulary/:id/edit` | Edit | Same form, prefilled, showing the saved image (`action: 'edit'`); PATCH, then the image change, then the detail page. Skeleton while loading; `ErrorState` on failure |
| `/vocabulary/:id` | Detail | Word as the page title, image (`VocabularyImage`, click to enlarge), word class tag and IPA (each only when present), meanings, date added, statistics card (times reviewed, correct, incorrect, last reviewed or "Never") with `NewBadge`, and a "Look it up" card with [dictionary links](dictionary.md). Actions: **Edit**, **Delete** (`ConfirmDelete`). Back link to the list |

Searching is on the [Search page](search.md); the list is for browsing and sorting.

## Form rules
- `vocabularyFormSchema` mirrors the backend: `word` ≤ 100, `vietnameseMeaning` ≤ 500, `englishMeaning` ≤ 1000, all required and trimmed; `wordClass` required (one of `WORD_CLASSES`); `ipa` optional, trimmed, ≤ 100 (`VOCABULARY_LIMITS.ipaMax`). It is applied per field with `zodRule()` (`src/shared/forms/zodRule.ts`), so messages are the shared `validation.*` translations.
- **Word class** is a single-choice `Select` (`WORD_CLASSES` in `src/config/constants.ts`, same list as the backend). The API value is the snake_case key; the label is `vocabulary.wordClass.<key>` in `en` and `vi` (Vietnamese: danh từ, động từ, tính từ, trạng từ, đại từ, giới từ, liên từ, thán từ, từ hạn định, cụm động từ, thành ngữ). `shared/components/WordClassTag.tsx` renders it as a tag everywhere it is displayed. The schema pipes a `z.string()` into the enum so an unselected Select reports "required", not "not valid". The `Select` sets `virtual={false}` (11 options).
- **Words saved before word classes existed** come back with `wordClass: null` (and `ipa: null`). They show no tag in the list and detail. The edit form starts with an empty word class and will not save until one is chosen. `ipa` accepts the API's `null` (`nullish`) and stays optional. IPA is free text (e.g. `/ˈæp.əl/`) and is shown exactly as typed.
- Inputs set `maxLength` + `showCount`, so users cannot exceed the limits by typing.
- Backend `VALIDATION_FAILED` issues appear under the matching field automatically. The data provider puts translated `errors` on the Refine `HttpError`, and Refine's antd `useForm` applies them.
- Counters are never editable.
- Unsaved changes trigger Refine's `warnWhenUnsavedChanges`.


## Image
- **Picker** (`components/VocabularyImagePicker.tsx`): choose / replace / remove, with a local preview (temporary object URL, released on change). It accepts JPEG, PNG, WebP and GIF up to 5 MB.
- `validateImageFile` (`imageFile.ts`) rejects other types and larger files **before** any request, with a translated inline message. The backend still checks the real file signature.
- The picker records only the user's intent, `ImageChange` = `keep` | `set(file)` | `remove`. Removing a file just chosen on a word without a saved image is `keep`.
- **Save order** (`hooks/useFinishVocabularySave.ts`), run from Refine's `onMutationSuccess`:
  1. text saved (POST/PATCH);
  2. `PUT /vocabularies/:id/image` (multipart, `api/vocabularyImageApi.ts`) or `DELETE …/image`;
  3. invalidate the word's detail + list queries;
  4. navigate to the detail page.
- If step 2 fails, the word **is** saved. A translated error says so ("“apple” was saved, but its image could not be saved: …") and the user lands on the edit page to retry.
- Images are separate requests (not inside the JSON body) so the image always belongs to an existing word, which means no orphan files on the backend. See [Backend images.md](../../../Backend/AI/Features/images.md).
- Every image has translated `alt` text ("Picture for “apple”").
- Images are shown with a plain `<img>`/antd `Image` request to the API; they are owner-only, so the browser sends the session cookie ([auth.md](auth.md#images), still to verify in a browser). Words and images belong to the signed-in account; nothing else changes in this feature.

## Notifications
`useVocabularyNotifications` names the word ("“apple” was added / saved / deleted"). Error toasts use the data provider's translated message. Pages that show an `ErrorState` set `errorNotification: false` to avoid a duplicate toast.

## Delete
`ConfirmDelete` (Popconfirm) shows "Delete “word”?" and explains that statistics are deleted too. The DELETE request is sent only after confirmation. On success: a notification, then navigation to the list. Refine invalidates the list queries.

## New badge
`isNewWord(word)` (`src/shared/utils/isNewWord.ts`) = `reviewCount === 0` → `NewBadge` in the list, detail and search results (review session in Phase 7).

## Tests (`pages/VocabularyPages.test.tsx`, full app with a fake API)
- List: rows + New badge + query params; empty state leading to create; error + Retry recovery.
- Create: empty submit shows 4 "required" errors (word, word class, both meanings) with no request; successful create (word class chosen from the Select, IPA typed) opens the detail page with the exact POST body incl. `wordClass` and `ipa`; backend field error shown under the field.
- List: word class tag and IPA shown; a legacy word (null) shows neither.
- Detail: statistics; word class + IPA; New + "Never"; delete only after confirmation, then back to the list; 404 message.
- Edit: loads values, PATCHes, redirects to detail; word class and IPA are prefilled and sent back; a legacy word with no word class is blocked with one "required" error (IPA stays optional).

`pages/VocabularyImages.test.tsx`:
- Create with image (preview, then POST before PUT with the file, then the image on the detail page).
- SVG and > 5 MB rejected in the browser with no request.
- Failed upload message + edit page.
- Edit: remove the saved image (PATCH, then DELETE); discard a new file (no image request).
- Detail: image `src`/`alt`, dictionary hrefs with `target`/`rel`; no image area when the word has none.

`imageFile.test.ts`: accepted types, size boundary.
