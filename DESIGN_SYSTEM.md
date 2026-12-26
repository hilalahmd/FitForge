# FITFORGE DESIGN SYSTEM — EDITORIAL MONOCHROME SPECIFICATION

## 1. Design DNA & Philosophy
FitForge unites high-fashion editorial athletic aesthetics (REF-A) with modern frosted-glass utility architecture (REF-B). The application operates under a single cohesive, high-contrast monochrome design system with functional color reserved strictly for status states and user photography.

### Color Tokens
- **Canvas (Hero/Public/Auth)**: Seamless studio gradient `--bg-top: #A9ABAE` → `--bg-mid: #BDBEC1` → `--bg-bottom: #D2D3D5`.
- **Canvas Dense (Tables, Forms, Admin, Trainer)**: High-legibility variant `--bg-dense-top: #E4E6E8` → `--bg-dense-bottom: #F3F4F5`.
- **Inks**:
  - `--ink-950: #0B0B0C` (Primary charcoal-black for solid emphasis buttons, floating FAB, heavy headings)
  - `--headline: #3A3B3D` (Editorial charcoal headline voice)
  - `--ink-700: #2A2D31` (Secondary headers, labels)
  - `--ink-500: #55595F` (Body text, compliant with WCAG 2.2 AA ≥4.5:1 contrast)
  - `--ink-300: #9EA3A9` (Dividers, structural frames)
  - `--label-bg: #FFFFFF` (Solid white background for label stacks)
- **Glassmorphic Layers**:
  - `Glass L1` (`rgba(255, 255, 255, 0.34)` + 28px blur + 140% saturation) for page canvases & deep hero panels.
  - `Glass L2` (`rgba(255, 255, 255, 0.62)` + 24px blur) for content tiles, stat cards, list items.
  - `Glass L3` (`rgba(255, 255, 255, 0.88)` + 32px blur) for modals, menus, bottom sheets.
  - `Border`: `rgba(255, 255, 255, 0.65)` (1px crisp edge)
  - `Line`: `rgba(11, 11, 12, 0.10)`
- **Dark Takeover Glass (Video Calling / Session Contexts Only)**:
  - `rgba(11, 11, 12, 0.82)` + 28px blur + `rgba(255, 255, 255, 0.12)` border.
- **Functional Status Colors**:
  - Success: `#067647` (Fills: `rgba(6, 118, 71, 0.10)`)
  - Warning: `#93370D` (Fills: `rgba(147, 55, 13, 0.10)`)
  - Danger: `#B42318` (Fills: `rgba(180, 35, 24, 0.10)`)

---

## 2. Typography & Hierarchy
Strictly two font voices across the product:
1. **Editorial Primary ("Inter Tight")**: Self-hosted WOFF2, weights 400, 500, 600, 700.
   - Used for all headlines, subheads, body copy, tables, controls, and label boxes.
   - Replaces all legacy Bebas Neue and `font-mono` usages.
   - Letter-spacing: `-0.04em` on display sizes, tracking `+0.16em` on uppercase eyebrows.
2. **Display Numerals & Wordmark ("Syne")**:
   - Reserved exclusively for the `FITFORGE` wordmark, hero greetings ("Good morning,"), and giant numerals (calories, streak days, weights, timers).

### Scales
- `Display XL`: `clamp(3rem, 7vw, 8rem)`, line-height `0.92`, tracking `-0.04em`
- `Display L`: `clamp(2.5rem, 4.5vw, 5rem)`, line-height `1.0`
- `Display M`: `clamp(1.5rem, 2vw, 2.25rem)`
- `Body`: `15–16px`, line-height `1.6`, color `--ink-700`
- `Small`: `13px`, line-height `1.5`
- `Meta / Eyebrow`: `11–12px`, uppercase, tracking `+0.16em`, font-weight `700`

---

## 3. Editorial Visual Primitives
- **LabelStack & LabelBox**: Sub-lines and callouts in black text on solid `#FFFFFF` rectangles (`box-decoration-break: clone`, radius `3px`, padding `4px 12px`, hugging the text).
- **PlusChip**: 14px black circle with white `+` sign joining specialties, benefits, and tags.
- **MetaCorner**: Tiny regular text placed top-left (brand/section) and top-right counter ("03 / 07") for slide counters, step indicators, and pagination.
- **HeroComposition**: Balanced visual layer stacking:
  - Background Canvas (`z-0`)
  - Headline Layer (`z-10`, charcoal, tight tracking)
  - Athlete Cutout / Photography Layer (`z-20`)
  - Glass Action Panels & Content (`z-30`)
  - Navigation (`z-100`)

---

## 4. Radii, Spacing & Z-Index Scale
- **Radii Scale**:
  - Label: `3px`
  - Controls: `12px`
  - Inputs & Dropdowns: `16px`
  - Tiles: `20px`
  - Panels & Modals: `28px`
  - Pills: `9999px`
- **Standard Z-Index Scale**:
  - Canvas: `z-0`
  - Headline: `z-10`
  - Cutout: `z-20`
  - Panels & Content: `z-30`
  - Navigation: `z-100`
  - Floating Action Button (Robot FAB): `z-110`
  - Dropdowns & Popovers: `z-120`
  - Modals & Sheets: `z-200`
  - Toasts & Global Alerts: `z-300`

---

## 5. Motion Guidelines
- Easing: `cubic-bezier(0.22, 1, 0.36, 1)`
- Durations: Fast UI feedback `160ms`, Standard transitions `240ms`, Smooth reveals `600ms`.
- Respects `prefers-reduced-motion: reduce` globally.

---

## 6. Usage Rules (added in the 2026-12 upgrade)

### Fonts in code
- Use `font-sans` (Inter Tight, then Inter and system-ui) and `font-syne` / `font-display` (Syne). Do not write arbitrary font classes such as `font-['Inter']`, because their fallback is a serif.

### Text on the grey canvas
- Small text placed directly on the studio gradient uses `#3F4247` or darker. `--ink-500` meets AA only on white or dense surfaces.
- Do not reduce text contrast with `opacity-*`. Pick a darker ink instead.

### Buttons and links
- `Button` (`src/shared/components/Button.jsx`) supports the variants `primary`, `secondary`, `ghost`, `tertiary`, `danger` and `glass`, and the sizes `xs` to `xl`.
  - Navigation uses `<Button to="/path">`, which renders a router link.
  - `onClick` is for actions only.
- Icon-only buttons need an `aria-label`. If a button's visible text is hidden on small screens, keep it in an `sr-only` span.

### Confirm dialog
- Use `useConfirm()` from `ToastContext`. Every destructive action goes through it.
- Appearance:
  - a white L3 card;
  - one danger colour, `#B42318` on `#FEF3F2`;
  - neutral for non-destructive confirmations.
- Keyboard:
  - Cancel has focus when the dialog opens.
  - Escape cancels.
  - Enter never confirms.

### Accessibility baseline (checked with axe-core, WCAG 2.2 AA)
- Every layout starts with a "Skip to content" link that targets `#main-content`. A scrollable `<main>` gets `tabIndex={0}`.
- Every input has a label, including file inputs, which use a visually hidden label.
- Progress bars take an `ariaLabel`. Status dots that carry meaning get `role="img"` and an `aria-label`.
- Purely decorative type, such as the giant footer wordmark, gets `aria-hidden="true"`.
- Grids start with `grid-cols-1` and add columns at breakpoints, so nothing overflows at 360 px.

### Floating AI button
- The floating AI button (`z-110`) is hidden on the chat, AI assistant and video pages, where it would cover their controls.

### Honest data
- Never show sample numbers, statuses or badges as if they were real.
- When data is missing, show an empty state that says what to do next.
- When a value is an estimate, label it as one. For example, the dashboard names the source of the calorie target.

---

## 7. Skins (added 2026-12-26)

The whole app uses the `atelier` skin. A skin only re-values the tokens in `frontend/src/styles/tokens.css`; components do not change.

| Skin | Where | Look |
|---|---|---|
| `atelier` | Every route: public site, sign-in pages, client app, coach and staff workspace | Warm paper canvas `#F2F0EC`, near-black ink `#1C1C1A`, hairline borders, near-square corners (2–4 px), light type with open tracking, almost no shadow |
| `editorial` (default tokens) | Not used by any route | The studio-grey system described in sections 1–5. Kept as the token defaults. |

How it works:
- `frontend/src/shared/utils/skin.js` picks the skin from the route and sets `data-skin` on `<html>`. It runs before the first render and again on every navigation.
- `frontend/src/styles/skin-atelier.css` holds the atelier token values and a few rules that tokens cannot express (page titles, display type, flat surfaces).
- `tailwind.config.js` reads these scales from tokens, so the standard utilities follow the skin:
  - radii: `rounded`, `rounded-md` to `rounded-3xl`, and `rounded-pill`;
  - shadows: `shadow-sm` to `shadow-2xl`;
  - font weights: `font-medium` to `font-black`;
  - fonts: `font-syne`, `font-display` and `font-mono`;
  - neutrals: the `gray`, `zinc` and `neutral` palettes.

Rules for new code:
- **Colour:** use token utilities (`text-ink-950`, `bg-ink-950`, `text-ink-500`, `border-glass-border`, `border-line`, `text-status-danger`). Do not write hex values in class names.
- **Shape:** pill-shaped controls (buttons, chips, tabs, segmented controls) use `rounded-pill`. Only true circles (avatars, dots, round icon buttons) use `rounded-full`.
- **Radius and shadow:** use the named scale (`rounded-tile`, `rounded-panel`, `shadow-card`), not arbitrary values such as `rounded-[24px]`.
- **Page titles:** every page has one `<h1>`. In the atelier skin it is set light, uppercase and tracked by the skin itself.
- **Text on the canvas:** `text-on-canvas` for display type set straight on the canvas; `text-ink-600` or darker for small text.

To give one area a different look, return another skin name from `skinForPath` in `skin.js` and add its token values in a new skin file.

Loading rules that go with the skin:
- **Fonts:** only Inter Tight is loaded, from `frontend/public/fonts`. Syne is no longer fetched from Google Fonts, because no route uses the `editorial` skin. If a route goes back to it, self-host Syne the same way; do not add a third-party font request.
- **Images:** photos in `frontend/public/images` are WebP, with `width` and `height` on the `<img>`. Anything below the first screen takes `loading="lazy"`. No background videos.
