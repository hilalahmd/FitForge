<div align="center">

# FitForge

**Online coaching that connects clients with personal trainers and wellness coaches. It includes nutrition and workout tracking, live video sessions, and AI tools.**

<a href="https://fitforge-hd.vercel.app/"><img src="https://img.shields.io/badge/Live%20Demo-000000?style=for-the-badge&logo=vercel&logoColor=white"/></a>

</div>

---

## What it does

FitForge has five roles: visitor, client, coach (personal trainer or wellness coach), manager and admin.

- **Clients** start free: a workout log, a nutrition and water tracker, progress check-ins, and 3 AI diet plans a month.
  - **Wellness plan:** adds chat with a coach, the Food AI meal scanner and the AI assistant.
  - **Personal Training plan:** adds booking live video sessions with the trainer.
  - Plans are paid once through Razorpay for a fixed period and do not renew automatically.
- **Coaches** apply with certificates. Once an admin or manager approves them, they:
  - build workout and diet plans for their own clients;
  - publish session slots and accept or decline bookings;
  - chat with clients, see their progress, and request payouts of their earnings.
- **Managers** review coach applications, handle reports about coaches, see which clients have gone quiet, and send notifications.
- **Admins** do everything managers do, and also manage users and managers, payouts, revenue, subscriptions and the audit log. Destructive actions ask for the password again.

AI features use Google Gemini for meal-photo estimates, diet plans and the assistant, and Stability AI for the optional physique preview. Every AI feature has a daily or monthly quota, and each one tells the user when the service is unavailable.

## Stack

- **Frontend:** React 19, Vite, React Router 7, Tailwind CSS 3, Framer Motion, Socket.IO client, WebRTC.
- **Backend:** Node.js, Express 5, MongoDB with Mongoose 9, Socket.IO 4, zod, multer, Razorpay, Cloudinary, Nodemailer.
- **Tests:**
  - Backend: vitest, supertest, mongodb-memory-server and socket.io-client.
  - End to end: Playwright (`playwright-core`) and axe-core.

## Run it locally

You need Node.js 20 or newer. You don't need a database, an AI key or a payment account to run it locally.

```bash
cd backend  && npm install
cd ../frontend && npm install

# Terminal 1: API on :5001 with a throwaway local MongoDB, seeded with one account per role
cd backend
SEED_PASSWORD='Choose-a-Str0ng-one' npm run dev:local

# Terminal 2: web app on :5173 (proxies /api and /socket.io to :5001)
cd frontend
npm run dev
```

- **Seeded sign-ins:** all accounts are `@fitforge.local` and use your `SEED_PASSWORD`:
  - `admin@`, `manager@`
  - `trainer@`, `coach@` (wellness)
  - `pending.trainer@`
  - `client.free@`, `client.wellness@`, `client.pt@`
- **OTP and password-reset emails** are printed in terminal 1.
- **`dev:local` never uses the database in `backend/.env`.** It turns off the AI, email and Cloudinary keys unless you set `DEV_LOCAL_USE_AI=true`. It accepts only `rzp_test_` Razorpay keys.
- **Local data** is kept in `DEV_LOCAL_DB_DIR`, by default `%LOCALAPPDATA%/fitforge-dev-db` or `~/.fitforge-dev-db`. Delete that folder to start clean.
- **In Git Bash**, start the frontend with `MSYS_NO_PATHCONV=1` in front of any command that contains `/api`.

To run against your own database instead, copy `backend/.env.example` to `backend/.env` and fill it in, then run `npm run dev`. Use a local or test database. `npm run seed` refuses to seed a database that isn't on localhost.

## Checks

```bash
cd backend  && npm test            # 97 API, auth, payment, scheduling and socket tests (in-memory DB)
cd frontend && npx eslint . && npm run build
cd e2e      && npm install && npm run attacks && npm run journeys && npm run pages && npm run a11y
```

See [`e2e/README.md`](e2e/README.md) for the end-to-end setup and [`docs/verification/`](docs/verification/README.md) for the latest results and screenshots.

## Security model (summary)

- **Sessions:** an httpOnly cookie holding an HS256 JWT. Staff sessions last 8 hours, everyone else's 7 days.
  - Changing or resetting a password, or "sign out everywhere", invalidates every existing session.
  - Unsafe requests need the `X-Requested-With: fetch` header, and an Origin must be on the allow list.
- **Access control is enforced on the server:**
  - by role;
  - by coach approval;
  - by the coach–client relationship;
  - by paid feature (`402 PLAN_REQUIRED`);
  - by the plan's expiry date.
- **Input handling:**
  - Every write route is checked with a zod schema.
  - Mongo operators in client input are rejected (`sanitizeFilter`).
  - File types are checked by their content.
  - Only three image routes accept bodies over 100 kb.
- **Payments:**
  - The server sets the price.
  - Verification and the webhook credit an order exactly once.
  - Coaches' bank account numbers are encrypted at rest, and revealing one is audited.
- **Rate limits:** per IP on sign-in (failures only), and per account on chat, uploads, bookings, payouts, payments and AI.

The full list of findings and decisions is in [`docs/UPGRADE_PROGRESS.md`](docs/UPGRADE_PROGRESS.md), and the API is described in [`docs/api-reference.md`](docs/api-reference.md).

## Scaling

Rate limits and Socket.IO presence are kept in memory, which is correct for one API instance. Before running more than one instance, move both to Redis, using a shared rate-limit store and the Socket.IO Redis adapter.

Through the Vercel `/socket.io` rewrite, sockets use long-polling. For WebSocket transport, serve the API from `api.<your-domain>` and set `VITE_SOCKET_URL` and `COOKIE_DOMAIN`.

## Deploying

- **Frontend:** Vercel. `frontend/vercel.json` rewrites `/api` and `/socket.io` to the API and sets the security headers.
- **API:**
  - Any Node host. Set every variable in `backend/.env.example`.
  - Production refuses to start in these cases (see `backend/config/env.js`):
    - any of `MONGODB_URI`, `JWT_SECRET` (32+ random characters), `BANK_ENCRYPTION_KEY` (32 bytes), the Razorpay keys and webhook secret, the email credentials or `CORS_ORIGINS` is missing;
    - the Razorpay key is a test key, unless `ALLOW_TEST_PAYMENTS_IN_PRODUCTION=true` is set.
- **One-off data migrations,** each a dry run by default: `npm run migrate:subscriptions` and `npm run migrate:bank-details`.

## Project layout

```
backend/   app.js (Express app), server.js (boot), modules/<feature>/{routes,controller,model}, middleware/, shared/, socket/, scripts/, tests/
frontend/  src/features/<role>/{pages,components,utils}, src/shared/{components,context,layouts,utils}
e2e/       browser walkthroughs, journeys, accessibility scan, attack replay
docs/      upgrade log, API reference, audit notes, verification results
```
