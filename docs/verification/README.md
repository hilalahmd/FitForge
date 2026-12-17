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
