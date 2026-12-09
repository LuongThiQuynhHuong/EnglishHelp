# Debugging techniques we used

1. **Reproduce small.** Run one file (`npx vitest run path/to/file.test.ts`) or one test (`-t "name"`). Set `DEBUG_PRINT_LIMIT=0` so Testing Library doesn't print the whole DOM.
2. **Read the error's real shape.** Trigger the failure on purpose (stop the database, send a bad file) and log the error object before writing the code that handles it (Phase 3, `databaseErrors.ts`).
3. **Read the library's source.** `node_modules/<package>/dist/*.mjs` is plain JavaScript. It explained Refine's menu button (Phase 9) and how its leave warning works (Phase 7).
4. **Mutation check.** Break the code on purpose and confirm a test fails, then restore it. It proved the unique-constraint test (Phase 6).
5. **A throwaway debug test.** When a test "can't find" something, write a tiny test that prints what the DOM actually contains, then delete it (Phase 8, dialogs).
6. **Passes alone, fails together?** Look for timing (timeouts, lazy loading, parallel load) or shared state (storage, database rows, globals).
7. **Smoke-test the real thing.** Run the built backend on a spare port (`PORT=3100`) and call it with `Invoke-RestMethod` or `curl`. Use read-only calls on your dev data, or re-imports that only produce duplicates.
8. **Use a real browser for layout.** Headless Chrome with device emulation and screenshots finds what jsdom can't (Phase 9).
9. **Follow the request id.** Every response has `X-Request-Id`; the same id is in the backend log line.
10. **Check encodings and line endings** when text looks wrong: a BOM or a re-encoded file is invisible in most editors.
11. **Reproduce a UI bug as a test first** (Phase 10b): the blank Google button only happened under `StrictMode`, so a test rendering with `{ strict: true }` failed first, then the fix made it pass.
12. **Let an integration test find the race.** Two simultaneous sign-ins gave `409` instead of `200`; a unit test that fails without the one-line fix keeps it fixed (Phase 10b).
13. **Stub the outside world.** A fake `window.google` in the browser tests and a fake verifier with a locally generated RSA key on the server mean no test needs the network or a real Google account.
14. **Console errors from a provider are often configuration.** Read the exact message (`origin_not_allowed`) and check the provider's dashboard before touching code.
15. **Read the platform's native source.** Whether Android sends the session cookie with `fetch` and `<Image>` was answered by reading React Native's `NetworkingModule.kt` and `FrescoModule.kt` for the installed version, then marked "not proven" until a device run (Phase 11).
16. **Read the types after an upgrade.** `fireEvent(...): Promise<void>` in RNTL 14 explained "passes alone, empty screen together" (Phase 11).
17. **Log the error a catch-all hides** (Phase 11). The phone said "Cannot reach the server" for an upload. A temporary `console.warn` in `httpClient`'s catch printed the real error (`Unsupported FormDataPart implementation`) in the Metro terminal; the backend log showed no request. Remove the log after use.
18. **Test the network from inside the device** (Phase 11). `adb shell` then `nc -w 20 <host> <port>` showed that the emulator gets no answer from a closed port, while `curl` on the PC was refused at once. The same check from both sides tells "refused" from "no answer".
19. **Timed screenshots for startup timing** (Phase 11). `uiautomator dump` takes seconds while a spinner runs, so its output has no reliable time. `adb exec-out screencap -p` in a loop, with the elapsed seconds in the file name, measured the 15 s timeout.
20. **Before committing:** `git status` and `git diff`; never commit `.env*` (except `.env.example`), `Backend/storage/` or certificates.

---

← [Troubleshooting index: symptom → where to look](troubleshooting.md) · [Index](README.md) · [Capstone exercise: add a `note` field](capstone-note-field.md) →
