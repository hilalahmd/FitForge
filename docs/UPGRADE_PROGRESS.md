# FitForge upgrade — progress log

Branch: `upgrade/security-ux-hardening` (from `redesign/fitforge-editorial`). Nothing pushed, merged or deployed.
Baseline commit: `191df43` (snapshot of the uncommitted redesign work; `backend/scripts/seed-demo-accounts.js` held back because it hardcoded a shared password).

## Current phase
Phase 1 (security, backend) — **done and committed** (`66e7154`).
Phase 2 (frontend/backend agreement) — **done and committed**. Every page uses the shared `apiClient`; all 62 undefined classes are defined; missing assets replaced; every page was opened as every role at 1440px and 390px against the local API with no failed calls, crashes or horizontal overflow.
Phase 3 (UI/UX per role) — **done and committed**. Every page scanned with axe-core (WCAG 2.0/2.1/2.2 A+AA rules) at 360, 390, 768, 1024 and 1440 px as every role; scripted journeys pass for visitor (sign-up, OTP, onboarding), client (book, cancel at limit, chat, log food, see coach plan), free client (locked feature → plans → coach checkout), trainer (accept booking, reply, build and assign a plan), admin (approve coach with re-auth; confirm dialog keeps focus on Cancel and Enter does not confirm) and manager.
Phase 4 (full check, docs, frontend audit) — **done and committed**. Results in `docs/verification/README.md`. The upgrade is complete; what remains is the owner actions below.

## How to resume
1. Read this file, then `docs/audit/security-findings.md`, `docs/audit/api-contract.md`, `docs/audit/component-contract.md`.
2. `cd backend && npm test` (vitest + supertest + in-memory MongoDB; no real DB, email, AI or payment calls).
3. Continue with the first finding whose status is not `fixed`.
4. Run the app locally without touching the Atlas DB: `cd backend && SEED_PASSWORD='<choose one>' npm run dev:local`, then `cd frontend && npm run dev` (Vite proxies `/api` and `/socket.io` to port 5001; set `VITE_API_URL=/api` if `frontend/.env` points elsewhere. In Git Bash prefix with `MSYS_NO_PATHCONV=1`, or Bash rewrites `/api` into a Windows path). Seeded logins are `admin@fitforge.local`, `manager@`, `trainer@`, `coach@`, `pending.trainer@`, `client.free@`, `client.wellness@`, `client.pt@` (all `@fitforge.local`, password = SEED_PASSWORD). OTP and reset emails are printed in the API console.

## Environment safety (decided in Phase 0)
- `backend/.env` points at a MongoDB Atlas cluster (db `FitForge`). It could be production, so **nothing in this upgrade connects to it**. Local runs and tests use `mongodb-memory-server`, started by `backend/scripts/dev-local.js` / the test setup, with `MONGODB_URI` overridden in the process env (dotenv never overrides existing vars).
- Razorpay keys in `backend/.env` are test keys (`rzp_test_`).
- Local runs blank the AI, Cloudinary and email credentials and set `EMAIL_TRANSPORT=console`, so no paid API or real email is used.
- **Secret exposure found:** `backend/.env` was committed in `d65a720`/`af2fc90` (removed in `ef9b6b4`), all on `origin/main`. The current `MONGODB_URI` (which includes the DB password) is identical to the committed one, so it is in public git history if the GitHub repo is public. Owner action O1.

## Baseline (Phase 0)
| Check | Backend | Frontend |
|---|---|---|
| npm audit | 18 (3 critical, 10 high, 5 moderate) | 20 (2 critical, 12 high, 6 moderate) |
| lint | no linter configured | 0 errors, 319 warnings |
| build | n/a | passes |
| tests | none | none |

Backend audit after upgrades (mongoose 9.13.6, nodemailer 10.6.7, zod 4.6.7, multer 2.5.0, express-rate-limit 8, nodemon pinned 3.1.11): **0 vulnerabilities**.

## Audit documents
- `docs/audit/security-findings.md` — every numbered finding confirmed with file:line, plus new findings N1–N20.
- `docs/audit/api-contract.md` — 131 call sites (124 raw fetch): 93 OK, 38 mismatches; 12 backend routes with no caller; socket events table.
- `docs/audit/component-contract.md` — shared component props, undefined CSS classes, missing assets, a11y smells (pending agent).

## Architecture decisions
- `backend/app.js` builds the Express app (importable by tests); `backend/server.js` only boots (env check, DB, sockets, listen). Socket.IO code moves to `backend/socket/`.
- `mongoose.set('sanitizeFilter', true)` globally. **Every legitimate operator filter must be wrapped in `mongoose.trusted()`** (imported as `T`), otherwise Mongoose rewrites `{ $gt: x }` to `{ $eq: { $gt: x } }` and the query silently matches nothing.
- `middleware/validate.js`: `validate({ body, params, query })` with zod 4; parsed values replace raw ones (unknown keys stripped). Express 5: missing body treated as `{}`, parsed query defined as own property. `rejectOperatorKeys` blocks `$`-keys and `__proto__` globally.
- One password rule (`validate.js#password`): 8–128 chars, upper, lower, digit — used by register, reset and change.
- `shared/http/errors.js`: `AppError` + helpers; `errorHandler` returns generic text for unexpected errors and logs detail with a request id. Controllers may `throw` (Express 5 forwards async errors).
- Sessions (`shared/security/session.js`): HS256 pinned; payload `{ sub, kind: 'user'|'manager', role, tv }`; `tv` must equal account `tokenVersion` (bumped on password change/reset, logout-all, and when Google takes over an unverified account). Admin/manager sessions 8h, others 7d. Cookie `SameSite=Lax` (configurable; `none` forces Secure).
- CSRF (`middleware/csrf.js`): unsafe methods need `X-Requested-With: fetch`; a present Origin must be allowlisted. Razorpay webhook exempt (signature-authenticated). Frontend `apiClient` must send the header.
- Step-up auth: `POST /api/auth/reauth` sets a 10-minute `ff_reauth` cookie; `requireReauth` guards destructive admin/manager actions (API returns `code: 'REAUTH_REQUIRED'`).
- OTPs and reset tokens stored as HMAC-SHA256 (keyed with JWT_SECRET), single use, reset token consumed atomically.
- Plans (`shared/security/plans.js`): free / wellness (coach chat, Food AI, AI assistant) / personal_training (+ bookings, video). `subscriptionExpiresAt` added; expired = free. Legacy paid users without a date keep access until `npm run migrate:subscriptions` runs (owner action O4).
- Coach sign-up: `POST /api/auth/register-coach` (role trainer|wellness_coach only). Pending/rejected coaches can log in (to see status / resubmit); trainer APIs need `requireApprovedTrainer`. Suspended coaches cannot log in.
- Email: `EMAIL_TRANSPORT=smtp|console|memory` (console/memory refused in production).
- Legacy `/api/sessions` (modules/video) **deleted**; My Coach moves to `/api/schedule` in Phase 2.
- AI quotas (`shared/security/quota.js`, per user, atomic, refunded when the provider fails): food scan 25/day, AI chat 60/day, physique analysis 5/day, projected image 3/day, diet plan 3/month free and 30/month paid.
- Food AI: the photo analysis is stored as a 24-hour `FoodScan`; logging a meal refers to `scanId`, so clients never send image URLs or base64 to the meal log. Meal date and slot come from the user's time zone.
- Physique preview (`/api/transformation`): needs `consent: true`; the photo is never stored (the client sends it again for each projected image); prompts are fixed server text; projected images are cached in memory for 30 minutes only; analysis text kept 24 hours.
- Nutrition: reading a day never creates a document; writes allowed only from 2 years ago to tomorrow (user's time zone); meal index 0–3.
- Seed (`scripts/seed.js`): password only from `SEED_PASSWORD`; refuses production and any non-localhost database unless `SEED_ALLOW_REMOTE=I_UNDERSTAND`. The old `seed-demo-accounts.js` (hardcoded password, never committed) is deleted.
- Migrations (`scripts/migrate-*.js`) default to a dry run; writing needs `--apply` and `MIGRATION_CONFIRM=<database name>`.
- Production wiring (#29): the frontend calls `/api` on its own domain (Vercel rewrite), so the session cookie is first-party and `SameSite=Lax` works without CSRF tokens. Socket.IO goes through a `/socket.io` rewrite (long-polling; Vercel rewrites cannot upgrade to WebSocket). For WebSocket transport, serve the socket from `api.<domain>` and set `COOKIE_DOMAIN=.<domain>` (same site, so Lax still applies).

## Findings status
Legend: fixed (test) · fixed, frontend in Phase 2 · not reproducible (reason) · deferred (reason). Tests live in `backend/tests/` (97 passing, 6 files).

| # | Finding | Status |
|---|---|---|
| 1 | Reset-token operator injection; validation; sanitizeFilter; hashed single-use secrets | fixed (auth.test: injection, hashed reset/OTP, single use; authz.test: query operators) |
| 2 | Google sign-in takeover / skipped coach checks | fixed (auth.test: Google cases) |
| 3 | Trainer approval server-side | fixed (authz.test #3; schedule.test pending coach) |
| 4 | Socket.IO trusts the client | fixed (socket.test: unauthenticated/suspended refused, stranger video room, no forged chat, malformed payloads) |
| 5 | Seed script hardcoded password | fixed (new `scripts/seed.js`; old file deleted; owner action O3 for accounts already in the live DB) |
| 6 | Plan creation without client ownership | fixed (authz.test #6) |
| 7 | Suspend/delete guards and cleanup | fixed (authz.test #7 #20: reauth, self, admin targets, data cleanup, coach with balance) |
| 8 | Public trainer endpoints leak whole documents | fixed (authz.test #8) |
| 9 | Chat history leak, no cap, call-log bypass | fixed (authz.test #9; call-log endpoint removed; history paged with `hasMore`) |
| 10 | Reviews without relationship, duplicates, rating range | fixed (authz.test #10) |
| 11 | Scheduling auth, duplicate bookings, hour ranges, timezone | fixed (schedule.test) |
| 12 | Paid features UI-only; subscriptions never expire | fixed (authz.test #12); UI shows an upgrade card on 402/`PLAN_REQUIRED` (Food AI, AI assistant, chat) instead of deciding locks from the plan name |
| 13 | Manager least privilege, revenue, password-hash leak | fixed (authz.test #13, N2/N5) |
| 14 | Payment read-then-write races; verify tied to creator | fixed (payment.test: verify+webhook race credits once, owner check) |
| 15 | createOrder accepts unapproved coaches / wrong plan; client-set price | fixed (payment.test #15, minimum price) |
| 16 | Payout race, clear-text bank numbers, audit | fixed (authz.test #16); existing rows need `npm run migrate:bank-details` (O4) |
| 17 | OTP/reset hashing, resend-OTP, re-registration, enumeration, password rule, token version, algorithm, throttling | fixed (auth.test) |
| 18 | Change-password endpoint | fixed (auth.test #18) |
| 19 | Coach registration path | fixed (auth.test #19) |
| 20 | Shorter staff sessions; re-auth before destructive actions; TOTP | fixed (8h staff sessions, `requireReauth`; authz.test). TOTP proposed, not built (O6) |
| 21 | multer 2, real file-type checks, Food AI image validation, smaller JSON limit | fixed (authz.test uploads + Food AI; 100kb default, 10mb only on 3 image routes) |
| 22 | Regex in createCustomExercise; size/range limits | fixed (authz.test #22; zod limits on every write route) |
| 23 | AI: server prompts, image cache, quotas, zod on output, no body photos, consent, no raw errors | fixed (authz.test #23 diet quota + consent; Food AI quota refund). Consent wording shown in the UI in Phase 3 |
| 24 | One error handler | fixed (authz.test #24) |
| 25 | Rate limits, helmet, vercel.json headers, CORS from env, startup env check, trimmed health | fixed (authz.test health; `config/env.js`; `frontend/vercel.json` CSP/HSTS/frame/permissions headers) |
| 26 | Audit log actor and action names | fixed (authz.test checks actor id and role on SUSPEND_USER, VIEW_BANK_DETAILS) |
| 27 | Frontend storage, redirect validation, leftovers, `fs.strict`, TURN config | fixed: `fs.strict`; user kept in memory only (old `fitforge_user` key removed); workout draft keyed per account and cleared on sign-out; `safeRedirect` for `?redirect=`; `copy_images.js`, repomix output and scratch scripts removed; TURN from `VITE_TURN_*` |
| 28 | npm audit | fixed: backend and frontend both 0 vulnerabilities (frontend `npm audit fix`, lockfile only); `e2e/` 0 |
| 29 | Production cookie and socket wiring; CSRF | fixed (auth.test #29 CSRF; Lax cookie, `/socket.io` rewrite); `apiClient` sends `X-Requested-With`, socket URL from `VITE_SOCKET_URL` or same origin |
| N1 | Bad-signature verify downgraded a paid order, then re-credited | fixed (payment.test N1) |
| N2 | Manager could read otp/reset hashes via ?role=admin | fixed (authz.test N2/N5) |
| N3 | Malformed socket payload crashed the process | fixed (socket.test malformed payloads) |
| N4 | Body operator injection in workout/payment/schedule | fixed (global `rejectOperatorKeys` + sanitizeFilter + zod) |
| N5 | Password hashes returned | fixed (`select:false`; authz.test N2/N5) |
| N6 | env read before dotenv | fixed (`import 'dotenv/config'` first) |
| N7 | trust proxy; in-memory limiters | fixed (`TRUST_PROXY_HOPS`, default 1). In-memory limiters are fine for one instance; a shared store is needed if the API is scaled out (O7) |
| N8 | Stack traces and insecure defaults outside production | fixed (generic errors in every environment; detail only in server logs) |
| N9 | Legacy sessions module | fixed (deleted) |
| N10 | Unbounded lists | fixed (limits/pagination on every list) |
| N11 | Profile upsert bypassed registration; unbounded prices | fixed (no upsert; price floor and ceiling) |
| N12 | populate of a non-existent `adminId` | fixed (removed) |
| N13 | Manager notifications to anyone | fixed (clients and coaches only, audited) |
| N14 | Unlimited reports | fixed (one open report per coach, 10/hour) |
| N15 | Nutrition document per date; NaN index | fixed (authz.test N15) |
| N16 | Enumeration on login/register | fixed (auth.test) |
| N17 | createManager password/email rules | fixed (shared password rule, email validation) |
| N18 | Express 5 undefined `req.body` → 500 | fixed (validate treats a missing body as `{}`) |
| N19 | Mass assignment | fixed (zod strips unknown keys; explicit field lists) |
| N20 | Clean areas (no missing auth, SSRF, path traversal, webhook issues, tracked secrets in current tree) | not reproducible — confirmed clean |

## Half-built features (decisions)
- Removed: chat call-log endpoint (no caller; bypassed chat rules), legacy `/api/sessions` video module (replaced by `/api/schedule`), `POST /api/users/assign-trainer` (assignment happens only through a verified payment), the free-plan path in `createOrder`, the booking "rebook" flag (never enforced).
- Finished: resend-OTP, change-password, coach registration, re-auth, payout bank-number reveal, meal-log from a scan, AI quota status (`GET /api/food-ai/quota`), nutrition item delete.
- Removed in the frontend (Phase 2): 1:1 chat calls; progress photo gallery (no backend); MyPlans week pills/locked weeks; settings switches that saved nothing (SMS, plan updates), fake device list and fake subscription card; profile "Register as Coach" callout (can't work for a verified email); dashboard rest-day numbers; Food AI "92% match"/"v2.4"; diet print "certified protocol" text and 7-day padding; physique preview invented fields and silhouette; unused `AdaptiveText`, `RecruiterGuideModal`, `ScrollReveal`.
- Finished in the frontend (Phase 2): Account security page for coaches and staff (change password, sign out everywhere); admin sets a manager password; notification preferences (push asked only when switched on); editing a Food AI result before logging; water goal; nutrition item remove; transformation consent and on-demand images; avatar upload and time zone; pending-coach "Check again".

## Phase 3 changes (UI/UX)
- Accessibility: skip links in every layout; focusable scroll region in the staff/coach shell; accessible names fixed (account menu, file inputs, progress bars, icon-only buttons, week dots); labels that matched visible text; contrast fixes for text on the grey canvas (`#3F4247`); decorative footer word hidden from assistive tech; fonts fall back correctly (no serif fallback).
- Confirm dialog restyled to the monochrome system (white card, one danger red); Cancel focused, Escape cancels, Enter never confirms.
- Navigation: calls to action that navigate are links (`Button to=`); landing hero has "Get started free" and "Find a coach" on the first screen; client nav no longer wraps; chat list opens a conversation in one click; floating AI button hidden where it covered the chat Send button.
- Booking: the slot picker lists every upcoming open slot (date filter optional), marks slots already booked, and explains the 3-upcoming limit instead of letting the server refuse.
- Plain copy on staff sign-in (no "root access"/"authorize & connect"); 404 page rewritten.
- Responsive: overflow fixed on the coach listing at 360 px (grid `grid-cols-1` base).
- Renamed `HevyWorkoutSection` → `WorkoutLogSection` (third-party product name).

## Phase 4 changes (full check)
- Frontend `npm audit fix`: 0 vulnerabilities (package-lock only, no version range changes).
- `e2e/` (own `package.json`, uses the installed Chrome or Edge through `playwright-core`):
  - `attacks.mjs` replays the Phase 1 attacks against the running API: 41/41 refused on a fresh local database. Output in `docs/verification/attack-replay.txt`.
  - `journeys.mjs` covers the role journeys: 24/24 steps pass.
  - `smoke.mjs` opens every page as every role at 1440 and 390 px: 120 page views, no failed calls, console errors or overflow. With `--axe` it also runs an axe-core scan.
- Screenshots of each role's main screens are in `docs/verification/screenshots/`.
- Docs:
  - README rewritten (no 1:1 calls, `dev:local` setup, checks, security model).
  - Both `.env.example` files completed.
  - `DESIGN_SYSTEM.md` gained a components and accessibility section.
  - `REDESIGN_CHECKLIST.md` replaced with the real status.
- Final numbers:
  - Backend tests: 97/97.
  - Frontend lint: 0 errors and 6 warnings (react-refresh "only export components" in context files), down from 319 warnings at baseline.
  - Build passes.
  - npm audit: 0 / 0 / 0 (backend, frontend, e2e).
- Known leftover: axe flags the footer's giant decorative "FITFORGE" word for contrast. It is `aria-hidden` decoration and is kept as a design choice.

## After the upgrade: atelier theme (branch `feature/atelier-theme`, 2026-12-26)
- Every page takes a new skin: warm paper canvas, light type, hairline borders, square corners. It was applied to the client-facing pages first, then to the coach, admin and manager workspace. See `DESIGN_SYSTEM.md` section 7.
- Hardcoded colours, radii and shadows were moved to token utilities (about 80 files); the landing hero was recomposed.
- Checked: frontend lint 0 errors, build passes; every page for every role at 390, 768 and 1440 px with no overflow or failed calls; axe-core finds only the decorative footer word; all 24 journey steps pass.
- Two accessibility fixes found on the way: wide tables are keyboard-scrollable (`Table.jsx`), and the coach dashboard's unread-messages tile takes its name from its text.
- **Bug fixed (backend):** browsers could not open the realtime connection. Express and Socket.IO both answered `/socket.io` long-polling requests and Express's 404 won, so live chat updates, live notifications and video signalling never connected from a browser (the tests used the WebSocket transport, which was not affected). `backend/httpServer.js` now registers Express before Socket.IO attaches; `socket.test.js` has a long-polling test. Backend tests: 98 passing.

## After the upgrade: loading speed (branch `feature/atelier-theme`, 2026-12-26)
Measured with Lighthouse (mobile, simulated slow 4G) against a local production build. Numbers and method are in `docs/verification/README.md`.

| Page | Score before | Score after | Largest paint before | after | Page weight before | after |
|---|---|---|---|---|---|---|
| `/` | 74 | 91 | 5.0 s | 3.2 s | 793 kB | 313 kB |
| `/plans` | 78 | 93 | 4.8 s | 2.9 s | 12,193 kB | 262 kB |
| `/auth/login` | 79 | 93 | 4.7 s | 2.9 s | 555 kB | 506 kB |
| `/trainers` | 81 | 92 | 4.5 s | 3.1 s | 420 kB | 266 kB |

What changed:
- **Public pages no longer wait for the session check.** The whole app used to show a loading screen until `/api/auth/me` answered, so a slow or sleeping API blocked even the home page. Now `/`, `/plans`, `/trainers` and coach profiles render at once for a browser that was not signed in last time (`AuthContext.jsx`). A browser that was signed in still waits, so a member never sees the visitor version first. The only thing stored for this is a yes/no flag, `fitforge_signed_in`, in localStorage.
- **The first page renders without a loading screen in between.** `main.jsx` fetches the first route's code before the first render (`shared/utils/lazyPage.js`). React otherwise keeps a fallback on screen for at least 300 ms.
- **Removed the 39 MB background video** on the plans page (it was shown at 25% opacity under a blurred layer) and 24 other files in `frontend/public` that nothing used. The folder went from 60 MB to 1.4 MB.
- **Images are WebP.** The four used images went from 2.4 MB to 0.26 MB together; the home hero is 45 kB (was 369 kB) and starts downloading before the page's script runs.
- **Google's sign-in script (105 kB) loads only on pages that show the Google button**, not on every page (`GoogleSignIn.jsx`).
- **The realtime client loads only for signed-in users** (`SocketContext.jsx`).
- **No more Google Fonts request.** It loaded Syne, which the atelier skin does not use, and it blocked rendering. The right two Inter Tight weights (400, 500) are preloaded.
- **Libraries are in their own files** (React, router, animation, icons), so a returning visitor keeps them cached across deploys (`vite.config.js`). `vercel.json` caches fonts for a year and images for a day.
- **API:** the public coach list query no longer carries reviews, certificates and payout details through its sort (`trainer.controller.js`). The server keeps proxy connections open for 120 s instead of Node's default 5 s (`server.js`), which avoids reconnects and occasional 502s behind a hosting proxy.
- Also corrected: the page description said "India's Premier…"; it now says what the product is.

Checked after the changes: backend tests 98 passing; frontend lint 0 errors; build passes; every page for every role at 390 px with no overflow, page errors or failed calls; all 24 journey steps pass; a browser test of the new loading behaviour (13 checks: home renders while the session check is held for 6 s, protected pages still wait, realtime connects by polling and WebSocket after sign-in, the flag is set on sign-in and cleared on sign-out).

Not done, on purpose:
- Caching the public coach list at the CDN. It would let the list show while the API wakes up, but a coach who edits their profile, or a suspended coach, would show stale data for a few minutes. Worth doing only if the API stays on a plan that sleeps.
- Replacing the animation library (framer-motion, 40 kB gzipped on every page). It is used in about 80 files.

## Deployment (2026-12-26)
The app is live. Details and how to redeploy are in `docs/DEPLOY.md`.
- Web app: https://fitforge-hd.vercel.app (Vercel, from `main`). `main` was fast-forwarded to the upgrade, theme and speed work.
- API: https://fitforge-api-g5l2.onrender.com (Render free plan, Singapore), created from `render.yaml` with the Render CLI.
- Database: a **new, empty** database `fitforge_prod` on the Atlas cluster of the account the owner signed in with (`cluster0.q7uruml`, AWS Mumbai), with its own user limited to that database.
- The cluster in `backend/.env` (`cluster0.89s1sbq`) belongs to a different Atlas account. It was not touched and the live site does not use it. Its password is the one in git history.
- First admin created with `npm run create-admin` (new script). Its sign-in is in the owner's private file, not here.
- Fixed on the way: `TRUST_PROXY_HOPS` was 2, which made every visitor look like one Cloudflare address, so all visitors shared the per-address rate limits. It is 4, checked against the API's own log.

Checked on the live site:
- 8 public pages at phone width: each renders, with no CSP violations, failed requests, unexpected 4xx/5xx or sideways scroll.
- Admin sign-in through the site reaches `/admin`; the session cookie is httpOnly, Secure and on the site's domain; four admin pages load without errors; sign-out ends the session.
- Realtime long-polling answers 200 through the site.
- API directly: health 200, Brotli compression, CORS allows only the site, a POST without the CSRF header gets 403.
- Lighthouse (mobile, simulated slow 4G): 96 on `/`, `/plans`, `/auth/login` and `/trainers`; largest paint 2.5 to 2.6 s.

Not checked on the live site: sign-up emails actually arriving, a Razorpay test payment, uploads to Cloudinary, the AI features, Google sign-in, and a live video session.

## Owner actions (need you, outside the repo)
- O1. The database password in git history belongs to the old cluster (`cluster0.89s1sbq`), which is in another Atlas account. The live site no longer uses it, but whoever owns that cluster should change the password or delete the cluster. Local `backend/.env` still points at it: change it to a local database. Also rotate the old Gmail app password from that commit if still valid.
- O2. Add to the production API env: `BANK_ENCRYPTION_KEY` (32 bytes, `openssl rand -hex 32`), `RAZORPAY_WEBHOOK_SECRET`, `CORS_ORIGINS`, and check `JWT_SECRET` is 32+ random characters and `EMAIL_USER`/`EMAIL_PASS` are set. Startup now fails without them (`config/env.js`). Local `backend/.env` also needs `BANK_ENCRYPTION_KEY`.
- O3. (Old database only; the live site now uses a new one.) The old database still has the old demo accounts (`alex.member@`, `sarah.coach@`, `marcus.admin@` on fitforge.dev) with the shared password that was in the deleted seed script. Delete them or reset their passwords. The demo admin especially.
- O4. (Only if old data is brought over; the new database does not need it.) Run both migrations against production (dry run first): `npm run migrate:subscriptions` and `npm run migrate:bank-details`, each with `MIGRATION_CONFIRM=<db name> ... -- --apply`.
- O5. Razorpay dashboard: add the webhook `https://fitforge-api-g5l2.onrender.com/api/payment/webhook` with the events `payment.captured`, `order.paid` and `payment.failed`, and put its secret in `RAZORPAY_WEBHOOK_SECRET`.
- O6. Decide on TOTP two-factor for admin and manager accounts (proposal: authenticator app, enforced for staff; a library such as `otplib`, about a day of work).
- O7. If the API is ever run on more than one instance, move rate limits and the Socket.IO adapter to Redis.
- O8. Live session video uses Google STUN only unless TURN is configured. For calls across strict NATs, get TURN credentials (e.g. Metered, Twilio) and set `VITE_TURN_URLS`, `VITE_TURN_USERNAME`, `VITE_TURN_CREDENTIAL` in the frontend env.
- O9. Privacy notice: say in the privacy policy that physique photos are analysed by Google Gemini and Stability AI and not stored, and that meal photos are stored with the meal log.
- O11. Decide whether an expired coach platform subscription should block coach features (today it only shows as expired).
- O10. Certificates are uploaded to Cloudinary as public raw files. Consider signed or authenticated delivery (deferred: needs Cloudinary account settings).
- O12. The repo lives inside OneDrive. OneDrive restored files deleted during this upgrade (including the old seed script with the shared password) and locked MongoDB's files. Move the repo out of OneDrive (or exclude it from sync), and after any OneDrive restore check `git status` for untracked files that should stay deleted.

- O13. Hosting speed: (a) Render's free plan stops the API after 15 minutes without traffic and the next request waits up to a minute; a paid instance stays on. (b) Create the Render service in the region nearest the Atlas cluster (Atlas shows the cluster's region on its overview page): every API request makes several database round trips, so a far-away database adds tens of milliseconds to each. `render.yaml` says Singapore, which is right for an Atlas cluster in Mumbai or Singapore.

- O14. Sign in as admin (details in `C:\Users\hilal\.fitforge\production.env`) and change the password. Keep a second copy of `BANK_ENCRYPTION_KEY` from that file somewhere safe.
- O15. Render: connect the repository to Render's GitHub app so pushes to `main` deploy the API by themselves (today it is a manual sync). Decide on a paid instance: on the free plan the API sleeps after 15 minutes and sign-in took about 4 seconds even when awake.
- O16. Google Cloud Console: check that `https://fitforge-hd.vercel.app` is under Authorised JavaScript origins for the OAuth client, then try Google sign-in on the live site.
- O17. Try the things not checked live: sign up with a real email (the code should arrive), a Razorpay test payment, a photo upload.

## Decisions log
- 2026-12-26: The live site uses a new, empty database rather than the old one, because the old cluster is in an Atlas account that was not available and its password is public. Old data can be imported later by whoever has that account.
- 2026-12-26: `TRUST_PROXY_HOPS=4` favours real visitors (each gets their own rate-limit bucket through Vercel) over callers who go straight to the Render address, who can forge their address. Closing that needs a secret header added by Vercel, or the API behind its own domain.
- 2026-12-26: The browser keeps a yes/no flag (`fitforge_signed_in`) so public pages can render before the session check for visitors, without showing members the visitor version first. No user data is stored.
- 2026-12-17: Did not connect to the Atlas DB in `.env` at all, rather than stopping — all runs are local in-memory, so there is no risk to production data.
- 2026-12-17: The physique preview stays available to every signed-in client (it was public in the UI), protected by tight daily quotas rather than put behind a plan.
- 2026-12-17: Booking history (`GET /api/schedule/bookings/my`) stays readable after a plan lapses; making new bookings needs the personal-training plan.
- 2026-12-17: Only active admins can act on admin accounts and nobody can act on their own account, so the "last admin" case cannot occur through the API; the guard stays as a safety net.
- 2026-12-17: The coach platform subscription (trial, then ₹399/month) stays informational: an expired coach is not locked out, because doing so would cut off their paying clients. Enforcing it is an owner decision (O11).
- 2026-12-17: 1:1 audio/video calls from chat were removed (`GlobalCallListener`, `VideoCallModal`); their socket events ignored the coach–client rules. Live video exists only for booked sessions (`join_video_room`).
- 2026-12-17: Every saved notification is pushed live (`shared/services/notify.service.js`); booking events now also create notifications so offline users see them.
- 2026-12-17: Global per-IP limit raised from 600 to 2000 requests / 15 min (offices share one IP; costly routes keep their own per-account limits). Sign-in (`/auth/login`, `/auth/google`) now counts failed attempts only (20 / 15 min per network), so successful sign-ins behind one IP don't lock others out (ratelimit.test).
- 2026-12-17: The frontend treats only a 401 from `/auth/me` as "signed out"; network errors, 429 and 5xx are retried (1s, 2s, 4s) instead of bouncing the user to the login page.
- 2026-12-17: `NutritionLog` no longer stores default targets (2000 kcal etc.) that looked real; targets come from the coach plan, the saved calorie target, or an estimate labelled as such. The estimate caps the deficit at 20% of TDEE (max 500 kcal) and never goes below 1200 kcal (women) / 1500 kcal (men), and understands goal `gain`.
- 2026-12-17: `npm run dev:local` keeps its database outside the repo (`DEV_LOCAL_DB_DIR`, default `%LOCALAPPDATA%/fitforge-dev-db` or `~/.fitforge-dev-db`) and disables MongoDB diagnostic capture, after OneDrive locking crashed the local database.
- 2026-12-17: Booking limit bug: finished sessions stayed `accepted` and counted toward "3 upcoming", so a client was locked out after 3 sessions. The limit now counts only sessions that have not ended (schedule.test).
