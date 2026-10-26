# FITFORGE BASELINE AUDIT (BEFORE REDESIGN)

This document records the baseline visual and technical state of all FITFORGE routes prior to the editorial redesign.

## 1. Visual Discrepancies in Baseline
- **Landing & Public**: Uses `#07080C` dark theme with vibrant orange `#F97316` and lime `#C4F135` accents, Bebas Neue headings, and hard-coded inline borders.
- **Client Dashboard**: Partially migrated to a light editorial prototype (`#eaebec`, Syne, white glass panels), but with `#F97316` orange accents, `force-dark-text` hacks in `index.css`, and a non-calm 0% rest-day state.
- **Trainer / Coach**: Dark blue/slate `#0F172A` theme with blue/orange badges, 12-item overflowing mobile menu.
- **Admin / Manager**: Mixed white card interface with inconsistent typography, inline tables lacking responsive mobile card transformations.
- **Auth Pages**: Black backgrounds with animated SVG track-lines and orange radial gradients; non-unified with the dashboard glass aesthetics.

## 2. Route Inventory & Baseline Screenshots
- Public Pages:
  - `/` (Landing): `docs/redesign/before/landing_before.webp` (6-slide presentation over `hero-bg.mp4`)
  - `/free-diet-plan`: High-contrast brutalist layout with monospace fonts, hook ordering bug.
  - `/trainers`: Dark listing with monospace tags and orange filters.
  - `/plans`: Dark pricing cards with lime green accents.
  - `/auth/login`, `/auth/register`: Dark cards with orange gradients.
- Protected Routes:
  - `/dashboard/*`: Mixed light dashboard with dark sub-pages (Chat, AI, Settings).
  - `/trainer/*`: Dark slate `#0F172A` layout.
  - `/admin/*`, `/manager/*`: Inconsistent light/dark table layouts.

## 3. Seeded Accounts Note
No seeded database test accounts were provided in the local backend repository. Baseline inspection conducted via direct route analysis, AST analysis, and public page capture.
