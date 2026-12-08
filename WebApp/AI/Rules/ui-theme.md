# UI, Theme and Accessibility

## Principles
Modern, minimal, responsive, accessible and consistent. Every data view has loading, empty and error states. Destructive actions need confirmation. Forms show validation feedback inline.

## Design tokens (`src/theme/tokens.ts`)
All visual values come from tokens. **Components never contain literal colors, font sizes, spacing, radii or shadows.** `src/theme/antdTheme.ts` maps the tokens onto Ant Design's `ConfigProvider` theme. Custom styles read the same tokens (via `theme.useToken()` or the exported constants).

| Brand color | Value | Allowed use |
|---|---|---|
| Primary | `#9ACD32` | Primary buttons, active menu item, progress, focus accents. **Text on it is black** |
| Secondary | `#889682` | Borders, dividers, icons, large secondary headings. **Not** for body text on white |
| White | `#FFFFFF` | Surfaces and background |
| Text | `#000000` | Primary text |

Supporting tokens (all contrast-checked):
| Token | Value | Use |
|---|---|---|
| `primaryText` | `#4A7300` | Any text that should "look primary": links, button hover text. The brand primary is unreadable as text |
| `primarySubtle` | `#EEF6E0` | Background of selected/active items (selected menu item) |
| `textSecondary` | `#4A5046` | Secondary text, descriptions |
| `background` | `#F6F8F3` | Page background behind white surfaces |
| `borderSubtle` | `#E3E7DF` | Decorative dividers only (interactive borders use `secondary`) |
| `success` / `warning` / `error` / `info` | `#2E7D32` / `#8A5300` / `#C62828` / `#1F6FB2` | Status text and icons |

Other token groups: typography (system font stack, so no network fonts; base size **16px** for readability), a 4px-based `spacing` scale, `radius`, `shadows`, and `dimensions` (40px controls for touch, content max width 1200px, phone header height, input widths, hairline border width).

### Ant Design overrides (`antdTheme.ts`)
Ant Design renders some text in `colorPrimary` by default. These overrides keep it readable; add one whenever a new component shows primary-colored text:
- `colorLink` = `primaryText`
- `Button.primaryColor` = black (primary buttons)
- `Button.defaultHover*` = `primaryText`
- `Menu.itemSelectedColor` = black on `primarySubtle`
- `Radio.buttonSolidCheckedColor` = black

`colorTextLightSolid` is **not** changed, because tooltips and other dark surfaces need white text.

### Contrast decisions (WCAG 2.2 AA)
| Pair | Ratio | Decision |
|---|---|---|
| White text on `#9ACD32` | ≈ 1.9 : 1 ❌ | Not allowed. Primary buttons use black text (`Button.primaryColor`) |
| Black text on `#9ACD32` | ≈ 11.2 : 1 ✅ | Primary buttons and badges |
| `#889682` on white | ≈ 3.1 : 1 ⚠️ | Interactive borders and icons (≥ 3 : 1 non-text), large text only. On `background` it is 2.9 : 1, so never use it as a border on the page background |
| `primaryText` `#4A7300` on white / `background` / `primarySubtle` | 5.6 / 5.3 / 5.1 : 1 ✅ | Primary-colored text |
| `textSecondary` `#4A5046` on white / `background` | 8.3 / 7.8 : 1 ✅ | Secondary text |
| Black on `primarySubtle` | 18.9 : 1 ✅ | Selected menu item |
| success / warning / error / info on white | 5.1 / 6.3 / 5.6 / 5.3 : 1 ✅ | Status text |
| Black on white | 21 : 1 ✅ | Body text |

`src/theme/contrast.test.ts` enforces every pair above. A new color pair must be added both here and to that test.

## Layout and navigation
- `AppLayout` (Refine `ThemedLayout`) with a sider menu: **Home, Vocabulary, Review, Search, Settings**, then **Log out** (an action Refine adds because the app has an auth provider). Below the antd `lg` breakpoint the sider becomes a drawer, opened by a floating menu button.
- **Phones:** Refine pins that menu button 64px from the top, where a header would be. `AppLayout` therefore renders its own phone-only header (`Header={MobileHeader}`, `dimensions.mobileHeaderHeight`, app title; desktop has no header), and the page content starts below the button (`controlHeight + spacing.xs`). Verified at 375px in headless Chrome in Phase 9, before accounts existed (no horizontal scrolling, nothing overlapped); the sign-in pages and the Log out item have not been checked at that width yet.
- **Signed-out pages** (`/login`, `/register`) are not inside `AppLayout`: `AuthPageFrame` centers one card, capped at `dimensions.authCardMaxWidth` (420px), with the app name and a small language select above it.
- Content width is capped for readability on large screens. Forms use a single column on mobile.
- The review session is usable one-handed on a phone: large answer input, the primary action within thumb reach.

## Components to reuse (`src/shared/components/`)
| Component | Use |
|---|---|
| `Page` | Every route's frame: `<h2>` title, optional actions, max width, keeps `document.title` in sync |
| `EmptyState` | No data yet / no results, with an optional call-to-action |
| `ErrorState` | Localized error (from any ApiError/HttpError) + Retry |
| `ConfirmDelete` | Danger "Delete" button behind a translated `Popconfirm` |
| `NewBadge` | Marks never-reviewed words (`isNewWord`); `primaryText` on `primarySubtle` |
| `HighlightedText` | Wraps search matches in `<mark>` |
| `NotFoundPage` | Catch-all route (Refine `ErrorComponent`, translated) |
| `VocabularyImage` | A word's image: translated `alt`, lazy loading, click to enlarge, size capped by `dimensions.imagePreview*` |
Add a shared component only when two or more features need it.

## Accessibility checklist
- Every interactive element is reachable and operable by keyboard, with a visible focus indicator (primary-color outline at ≥ 3 : 1 against the background).
- Form fields have labels. Errors are announced (antd `Form.Item` validation status + `aria-describedby`).
- Icon-only buttons have translated `aria-label`s.
- Color is never the only signal: correct/incorrect results also use icons and text.
- `<html lang>` follows the active language.
