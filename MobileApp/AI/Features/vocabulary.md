# Feature: Vocabulary (list, create, edit, detail, image)

**Status:** ✅ Done (Phases 13–14, 2026-12-08). Form rules, notifications, delete and the New badge match the [WebApp](../../../WebApp/AI/Features/vocabulary.md). API: [Backend vocabulary.md](../../../Backend/AI/Features/vocabulary.md), [images.md](../../../Backend/AI/Features/images.md).

## Screens
| Route | Screen | Notes |
|---|---|---|
| `/vocabulary` (tab) | `VocabularyListScreen` | Infinite scroll (`DEFAULT_PAGE_SIZE` = 20 per page, `useInfiniteQuery`), pull to refresh, sort menu (`VOCABULARY_SORT_OPTIONS`: newest, oldest, A–Z, Z–A, most incorrect, recently reviewed), FAB "Add word" |
| `/vocabulary/create` | `VocabularyCreateScreen` | Saves, then replaces itself with the detail screen. If the word saved but the image failed, it opens the edit screen with the reason |
| `/vocabulary/:id` | `VocabularyDetailScreen` | Header title = the word; fields, review statistics, dictionary links, Edit, Delete (confirmation dialog) |
| `/vocabulary/:id/edit` | `VocabularyEditScreen` | Header title "Edit “word”"; goes back after saving |

The list on a phone is a list of rows, not a table: word, word class, meanings, correct/incorrect counts, New badge, thumbnail. Sorting is a menu instead of column headers.

## Form (`components/VocabularyForm.tsx`)
`react-hook-form` + the WebApp's Zod schema (`vocabularySchema.ts`): word, Vietnamese and English meanings and word class required, IPA optional, trimmed and length-limited (`VOCABULARY_LIMITS`). Word class is a row of chips (`WordClassPicker`). Backend field errors show under their inputs.

## Image (`components/VocabularyImagePicker.tsx`, `imageFile.ts`)
- **Choose image** (photo library) or **Take photo** (camera, JPEG quality `IMAGE_UPLOAD.cameraQuality`). Each asks for its permission first; a refusal shows `vocabulary.image.permissionDenied`.
- Checked before upload: type in `IMAGE_UPLOAD.acceptedTypes`, size ≤ 5 MB (when the picker reports it).
- The upload file name is derived from the MIME type (`image.jpg`, `image.png`, …), because the backend requires MIME type, extension and file signature to agree; picker file names are not trusted.
- Saving is two steps (text, then image), like the WebApp; an image failure keeps the saved word and reports the reason.
- Display: React Native `Image` with the API's image URL; a placeholder icon if it fails to load. The cookie must reach `GET /images/:key` ([networking-and-auth.md](../Rules/networking-and-auth.md#session-the-native-cookie-jar)).
- Permission prompts: Android shows its own; iOS text comes from `native-locales/{en,vi}.json` (`app.config.ts`). The microphone permission is blocked (photos only).

## Tests
`src/test/journeys/vocabulary.test.tsx`: list → detail; create (trimmed word, chosen word class, snackbar); required fields block the request; delete after confirmation; search. `imageFile.test.ts`: type and size checks, upload naming.

Uploads go through `XMLHttpRequest`, not `fetch` (see [networking-and-auth.md](../Rules/networking-and-auth.md#uploads-use-xmlhttprequest)); `httpClient.test.ts` checks the transport.

## Device checks
Android emulator, 2026-12-09: library pick → upload (`PUT …/image` 200) → image on the detail screen and in the list: seen. The first run failed with "Cannot reach the server" until uploads moved to `XMLHttpRequest`.

**Not proven yet:** picking with the camera; a phone on the LAN.
