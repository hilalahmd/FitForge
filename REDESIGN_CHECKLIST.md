# FitForge redesign: current status

This page replaces the earlier checklist, which marked every phase `[COMPLETED]` without anything checking it. The status below comes from automated checks run on 2026-12-17, during the security and UX upgrade on branch `upgrade/security-ux-hardening`. Details and screenshots are in [`docs/verification/README.md`](docs/verification/README.md). The design rules are in [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md).

## How "done" was checked

For every page, as every role that can open it:
- **Real data:**
  - The page loads through the shared `apiClient` against the local API.
  - No failed API calls, page errors or blank renders.
  - No invented numbers or statuses.
- **Responsive:** no horizontal overflow at 360, 390, 768, 1024 and 1440 px.
- **Accessible:** axe-core finds no WCAG 2.0, 2.1 or 2.2 A/AA issue, apart from the exception listed below.
- **Journeys:** the main tasks for each role work in a real browser (`e2e/journeys.mjs`).

## Status by area

| Area | Pages | Status |
|---|---|---|
| Public | Landing, coach listing, coach profile, plans, free diet plan, physique preview, 404 | Done. The landing page now has "Get started free" and "Find a coach" on the first screen. |
| Auth | Login, register, email verification (OTP), forgot and reset password, coach login, registration and resubmission, admin and manager logins | Done. Staff sign-in copy is in plain language. |
| Client | Dashboard, nutrition, Food AI, AI assistant, my plans, my coach, schedule, chat, progress, profile, settings, subscription | Done. Paid features show an upgrade card when the server answers `PLAN_REQUIRED`. |
| Coach (trainer and wellness coach) | Dashboard, clients, client analytics, workout plans, diet plans, plan builder, schedule, chat, earnings and payouts, certificates, profile, account security, pending and resubmit screens | Done |
| Manager | Dashboard, coach approvals, users, reports, client monitor, account security | Done |
| Admin | Dashboard, users, managers, approvals, payouts, revenue, subscriptions, audit log, account security | Done. Destructive actions ask for the password again. |
| Live session video | Video room for booked sessions | Works between booked participants. Not tested across two real devices; see the verification notes. |

## Removed instead of finished

Each of these is listed with its reason in `docs/UPGRADE_PROGRESS.md`, under "Half-built features":
- 1:1 calls from chat;
- the progress photo gallery;
- fake settings switches, devices and subscription cards;
- the MyPlans locked-week pills;
- decorative "accuracy" badges.

## Known exceptions

- The decorative "FITFORGE" word in the footer fails the contrast check on purpose. It is `aria-hidden` decoration.
- No screen reader (NVDA or VoiceOver) has been tried yet. Keyboard behaviour in dialogs is covered by the automated checks.
