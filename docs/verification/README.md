# Verification (Phase 4), 2026-12-17

Every check below ran against a local copy of the app: `npm run dev:local`, which uses a throwaway MongoDB and no AI, email or payment calls, plus the Vite dev server. The scripts are in [`e2e/`](../../e2e/README.md), so you can run them again.

| Check | Result | How to run it |
|---|---|---|
| Backend tests (vitest, supertest, in-memory MongoDB, socket.io-client) | 97 passing in 6 files | `cd backend && npm test` |
| Frontend lint | 0 errors. 6 warnings, all `react-refresh/only-export-components` on context files (development only). Baseline was 0 errors and 319 warnings. | `cd frontend && npx eslint .` |
| Frontend build | passes; main JS bundle 488 kB (153 kB gzip), CSS 103 kB | `cd frontend && npm run build` |
| npm audit | backend 0 vulnerabilities, frontend 0 (baseline 18 and 20) | `npm audit` in each folder |
| Attack replay against the running API | 41 of 41 refused; see [attack-replay.txt](attack-replay.txt) | `cd e2e && npm run attacks` |
| Role journeys through the UI | all 24 steps pass (below) | `cd e2e && npm run journeys` |
| Every page, every role, at 1440 and 390 px | 120 page views with no failed API calls, page errors, blank pages or horizontal overflow | `cd e2e && npm run pages` |
| Accessibility (axe-core 4.14, WCAG 2.0, 2.1 and 2.2, levels A and AA) | scanned at 360, 390, 768, 1024 and 1440 px; everything found is fixed except one decorative footer watermark, which is `aria-hidden` (decoration is exempt from the contrast rule) | `cd e2e && npm run a11y` |

## Loading speed (added 2026-12-26)

Lighthouse 12, mobile preset with its default simulated slow 4G and 4x CPU slowdown, against `vite build` served by `vite preview` on this computer, with the local API. One run per page, so treat differences of a few points as noise.

| Page | Score | First paint | Largest paint | Blocking time | Layout shift | Page weight | Requests |
|---|---|---|---|---|---|---|---|
| `/` before | 74 | 2.3 s | 5.0 s | 274 ms | 0.002 | 793 kB | 20 |
| `/` after | 91 | 2.1 s | 3.2 s | 40 ms | 0 | 313 kB | 20 |
| `/plans` before | 78 | 2.4 s | 4.8 s | 126 ms | 0.007 | 12,193 kB | 17 |
| `/plans` after | 93 | 2.1 s | 2.9 s | 24 ms | 0 | 262 kB | 17 |
| `/auth/login` before | 79 | 2.6 s | 4.7 s | 5 ms | 0 | 555 kB | 22 |
| `/auth/login` after | 93 | 2.1 s | 2.9 s | 13 ms | 0 | 506 kB | 24 |
| `/trainers` before | 81 | 2.4 s | 4.5 s | 2 ms | 0 | 420 kB | 19 |
| `/trainers` after | 92 | 2.1 s | 3.1 s | 34 ms | 0 | 266 kB | 21 |

Without throttling, on the same computer, the largest paint went from 951 ms to 228 ms on `/`, 1143 ms to 381 ms on `/plans`, 736 ms to 372 ms on `/auth/login` and 743 ms to 297 ms on `/trainers`.

These are local numbers. On the live site (https://fitforge-hd.vercel.app, measured 2026-12-26 from India, same Lighthouse settings, one run per page) all four pages scored 96, with first paint at 1.9 s, largest paint at 2.5 to 2.6 s and no layout shift. The live scores are higher than the local ones because Vercel serves Brotli over HTTP/2 from a nearby edge.

To run it again: `cd frontend && npm run build && npx vite preview --port 5174`, then `npx lighthouse http://localhost:5174/ --only-categories=performance`.

The main script is now 90 kB (25 kB gzipped) plus four library files that stay cached between deploys: React 181 kB (57), animation 120 kB (40), router 39 kB (14), icons 30 kB (11). The bundle size in the table at the top of this page is from before this change.

## Journeys

- **Visitor:**
  1. The landing page shows a sign-up link on the first screen.
  2. Browse coaches.
  3. Register.
  4. Verify the email with the OTP.
  5. Onboarding ends on the dashboard.
- **Client (Personal Training):**
  1. Book a live session. At the 3-session limit, cancel one first through the confirm dialog.
  2. Message the coach.
  3. Log food by hand.
- **Trainer:**
  1. See the assigned client.
  2. Accept the booking.
  3. Reply in chat.
  4. Build a workout plan and assign it.
- **Client:** sees the coach's new plan and its exercises, at 390 px.
- **Free client:**
  1. A locked feature offers a link to the plans page.
  2. Subscribe from a coach's card and reach the checkout plans.
- **Admin:**
  1. On the confirm dialog, focus starts on Cancel and Enter does not confirm.
  2. Approve the pending coach after re-entering the password.
- **Manager:** reports and the coach monitor load with real data.

## Screenshots

[`screenshots/`](screenshots/) holds each role's main pages at 1440 px and 390 px, plus the final screen of every journey (`journey-*.png`).

## What was not verified

- **Real Razorpay checkout.** The hosted payment window was not automated. Order creation, verification and the webhook are covered by `payment.test.js` with signed payloads.
- **Gemini and Stability AI.** These calls were not made, because paid keys are blanked locally. The "service unavailable" path and the quota refund on failure are tested.
- **Live video between two browsers and TURN relays.** These need two real devices and a TURN provider (owner action O8). Access to the video room is tested.
- **Email delivery.** The SMTP transport was not exercised; local runs print messages to the console.
- **Screen-reader passes (NVDA, VoiceOver) and manual keyboard-only walkthroughs.** The automated checks cover names, roles, focus order in dialogs and contrast, but not the full experience.
- **Production deployment settings.** The Vercel headers and rewrites, and the API environment, need the hosting accounts (owner actions O1, O2 and O5).
