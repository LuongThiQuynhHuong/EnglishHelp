# UI, Theme and Accessibility

## Principles
Same product as the WebApp: modern, minimal, accessible, consistent. Every data view has loading, empty and error (with Retry) states. Destructive or hard-to-undo actions need a confirmation dialog. Forms show validation under the field. Primary actions sit within thumb reach.

## Design tokens (`src/theme/tokens.ts`)
All visual values come from tokens: `colors`, `typography` (system fonts, base 16), `spacing` (4-based), `radius`, `elevation`, `dimensions` (48dp touch target, image heights, icon sizes, dialog max height), `opacity`. **Components never contain literal colors, font sizes, spacing, radii or elevation.**

The palette is the WebApp's ([WebApp ui-theme.md](../../../WebApp/AI/Rules/ui-theme.md#design-tokens-srcthemetokensts)); this file only documents how the mobile UI kit uses it. Mobile-only tokens: `backdrop` (dialog dim layer), `errorSubtle` `#FDECEC` and `successSubtle` `#E8F5E9` (message and result backgrounds).

## React Native Paper theme (`src/theme/paperTheme.ts`)
Paper (Material 3) paints text buttons, links, focused input labels, switches and radio buttons in `primary`. The brand green is unreadable as text, so:

| Paper role | Token | Why |
|---|---|---|
| `primary` / `onPrimary` | `primaryText` / white | Readable primary-colored text; filled buttons are dark green with white text |
| `primaryContainer` / `onPrimaryContainer` | brand `primary` / black | FAB and containers keep the brand green, with black content |
| `secondaryContainer` / `onSecondaryContainer` | `primarySubtle` / black | Selected segmented buttons and chips |
| `outline` / `outlineVariant` | `secondary` / `borderSubtle` | Interactive borders (≥ 3 : 1) / decorative dividers |
| `error`, `errorContainer` | `error`, `errorSubtle` | Validation and error messages |
| `roundness` | `radius.md` | |

Add a role mapping here when a new Paper component shows a color that is not covered.

## Contrast decisions (WCAG 2.2 AA)
Ratios computed with `src/theme/contrast.ts`.

| Pair | Ratio | Decision |
|---|---|---|
| Brand `#9ACD32` on white | 1.9 : 1 ❌ | Never as text or as Paper `primary` |
| Black on brand `#9ACD32` | 11.2 : 1 ✅ | FAB, badges, containers |
| White on `primaryText` `#4A7300` | 5.6 : 1 ✅ | Filled (contained) buttons |
| `primaryText` on white / background / `primarySubtle` | 5.6 / 5.2 / 5.0 : 1 ✅ | Text buttons, links, active tab |
| Black on `primarySubtle` | 18.9 : 1 ✅ | Selected items |
| `textSecondary` on white / background | 8.3 / 7.8 : 1 ✅ | Descriptions, inactive tab |
| `secondary` `#889682` on white | 3.1 : 1 ⚠️ | Borders and icons only (non-text ≥ 3 : 1) |
| success / warning / error / info on white | 5.1 / 6.3 / 5.6 / 5.3 : 1 ✅ | Status text and icons |
| error on `errorSubtle` · success on `successSubtle` | 4.9 · 4.6 : 1 ✅ | Error messages, result rows |

`src/theme/contrast.test.ts` enforces every pair above and that Paper's `primary` is `primaryText`. A new pair goes into both this table and that test.

## Layout and navigation
- Bottom tabs (`expo-router/js-tabs`): Home, Vocabulary, Review, Search, Settings, with Material Community icons; active color `primaryText`, inactive `textSecondary`.
- Pushed screens (word create/detail/edit, review session/results) use the native stack header with a translated title; the detail and edit screens set the word as their title once it has loaded.
- `Screen` (`shared/components/Screen.tsx`) is every screen's frame: background, safe-area edges, padding, keyboard avoidance, optional pull-to-refresh and pinned footer. Use `variant="fixed"` when the screen has its own `FlatList` (lists must not be nested in a ScrollView).
- Portrait only (`app.config.ts`); light theme only.

## Components to reuse (`src/shared/components/`)
| Component | Use |
|---|---|
| `Screen` | Screen frame (see above) |
| `LoadingState` · `EmptyState` · `ErrorState` | Data view states (`ErrorState` maps any error to a localized message + Retry) |
| `FormTextInput` | Paper text input bound to react-hook-form; translated error or hint under it; accessibility label |
| `FormError` | A form-level failure above the submit button (alert role) |
| `ConfirmDialog` | Confirmation with translated title, text, confirm and optional cancel label; `destructive` colors the confirm button |
| `LanguageSwitch` | Segmented English / Vietnamese picker |
| `StatTile` | A number with its label (dashboard, results, import report) |
| `NewBadge` · `WordClassTag` · `HighlightedText` · `VocabularyImage` | Word presentation |

The app-wide snackbar (`useSnackbar()` from `providers/SnackbarProvider.tsx`) shows short confirmations and errors that have no screen of their own. Add a shared component only when two or more features need it.

## Accessibility checklist
- Touch targets ≥ 48dp (`dimensions.touchTarget`); Paper buttons and list items meet it.
- Every input has a label and an `accessibilityLabel`; icon-only buttons have a translated `accessibilityLabel`; images have a translated `alt`/`accessibilityLabel`.
- Card titles that name a form or a screen section use `accessibilityRole="header"`.
- Color is never the only signal: correct/incorrect results also use icons and text.
- Error messages use the alert role (`FormError`, `ErrorState`).
