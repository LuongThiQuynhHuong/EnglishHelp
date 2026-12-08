# Phase 9 — Shipping quality: bundle size, real browsers, whole journeys

**Goal:** a smaller, cacheable WebApp build; the production build checked in a real browser (desktop and phone); one integration test that runs the whole product; documentation that matches the code.

## What you learn
1. **Route-level code splitting:** each page is downloaded when first opened (`React.lazy` + `Suspense`).
2. **Vendor chunks and caching:** libraries in separate files that stay cached when only app code changes.
3. **Where to put `Suspense`:** inside the layout, so the menu stays visible while a page loads.
4. **Real-browser checks:** jsdom has no layout; a headless browser with device emulation finds visual bugs tests can't.
5. **Reading library source** to understand a layout bug (where Refine places its menu button).
6. **CSS resets:** browsers add default styles (e.g. an 8px body margin) unless you reset them.
7. **Journey tests:** one ordered test that uses every feature through HTTP.
8. **Flaky tests:** "passes alone, fails in the full run" means timing or shared state.
9. **Docs hygiene:** automated link checks; statuses and code maps that match reality.

## Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Lazy pages | [lazyPage.ts:10](../WebApp/src/app/lazyPage.ts#L10), [AppRoutes.tsx](../WebApp/src/app/AppRoutes.tsx) | `lazyPage(() => import('…'), 'PageName')` |
| Vendor chunks | [vite.config.ts:16](../WebApp/vite.config.ts#L16) | `VENDOR_CHUNK_GROUPS` with priorities |
| Suspense inside the layout | [AppLayout.tsx:56](../WebApp/src/app/AppLayout.tsx#L56) | Fallback skeleton |
| Phone header fix | [AppLayout.tsx:23](../WebApp/src/app/AppLayout.tsx#L23) | The comment explains Refine's 64px button offset |
| CSS reset | [main.tsx:5](../WebApp/src/main.tsx#L5) | `antd/dist/reset.css` |
| Longer waits for lazy pages in tests | [setup.ts:14](../WebApp/src/test/setup.ts#L14) | `asyncUtilTimeout` |
| Journey test | [journey.int.test.ts:20](../Backend/tests/integration/journey.int.test.ts#L20) | Six ordered steps through HTTP |
| Browser checklist results | [WebApp testing.md](../WebApp/AI/Rules/testing.md#manual-end-to-end-checklist) | What was verified, what's left |

## Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| The build warned about a 1.94 MB JavaScript file | Everything (all pages and libraries) in one bundle | Lazy pages + vendor chunks: entry 17 KB, pages 1–7 KB | Measure the build output; split by route first |
| After splitting, one page test failed only in the full run | `findBy*` waits 1 s by default; the first test in a file now also loads the page module | `configure({ asyncUtilTimeout: 5_000 })` | Passes alone + fails in suite = timing or shared state |
| Headless Chrome screenshots at 375px looked clipped | `--window-size` can't go below Chrome's minimum window width | Drove Chrome through the DevTools protocol with real device emulation | Verify your tool before trusting what it shows |
| On phones, the menu button covered the first card on every page | Refine pins the drawer button 64px down, where its header would be, but that header only renders for logged-in users | A phone-only header with the app name fills that space ([AppLayout.tsx:23](../WebApp/src/app/AppLayout.tsx#L23)) | Read the library's source (`node_modules`) to find the real cause |
| A white 8px frame around the app | No CSS reset: the browser's default body margin | Import antd's reset | Start every app with a reset |
| Regex escapes kept disappearing when edited through the shell | Shell quoting removed backslashes | A helper that needs no escapes (`packagesPattern`, [vite.config.ts:10](../WebApp/vite.config.ts#L10)) | Prefer code that doesn't need fragile escaping |
| A doc link pointed to a missing heading | Anchors change when headings change | A link-check script over all Markdown files | Docs drift unless something checks them |

**Try it:**
- In `WebApp`, run `npm run build` and note the size of `antd-*.js`. Change one translation text and build again: which file names change, and which stay the same (and stay cached)?
- In Chrome DevTools, open the Network tab, load Home, then click Settings. Which new `.js` file is downloaded on that click?
- Remove `<MobileHeader />` (pass no `Header` to `ThemedLayout`), run `npm run dev`, and switch DevTools to a phone size. What does the menu button cover?

---

← [Phase 8 — Settings and a backup you can trust](phase-08-settings-and-backup.md) · [Index](README.md) · [Interlude — Changing a live data model: word class and IPA](phase-09b-word-class-and-ipa.md) →
