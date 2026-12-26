# Deploying FitForge

The web app runs on Vercel. The API runs on Render and the web app reaches it through Vercel rewrites, so the browser only ever talks to one domain.

## 1. Database (MongoDB Atlas)

1. **Change the database user's password.** In Atlas: Database Access → the user → Edit → Edit Password → Autogenerate → copy it → Update User. The old password is in this repository's public history.
2. **Allow Render to connect.** In Atlas: Network Access → Add IP Address → Allow access from anywhere (`0.0.0.0/0`). Render's free plan has no fixed outgoing address.
3. Build the connection string: Database → Connect → Drivers. Put the new password in it and keep the database name (`/FitForge`) before the `?`.

## 2. API (Render)

1. Sign in at render.com with GitHub and give it access to this repository.
2. New → Blueprint → pick this repository and the branch to deploy. Render reads `render.yaml`.
3. Fill in the values it asks for:

| Key | Value |
|---|---|
| `MONGODB_URI` | The connection string from step 1 |
| `BANK_ENCRYPTION_KEY` | Run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and paste the output. Keep a copy somewhere safe: without it, saved bank account numbers cannot be read. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Your Razorpay test keys (`rzp_test_...`) |
| `EMAIL_USER`, `EMAIL_PASS` | A Gmail address and a new app password for it (Google Account → Security → 2-Step Verification → App passwords). Sign-up codes and password resets are sent from it. |
| `GOOGLE_CLIENT_ID` | The same OAuth client ID the web app uses |
| `CLOUDINARY_*` | From the Cloudinary dashboard. Uploads (photos, certificates) need them. |
| `GEMINI_API_KEY`, `STABILITY_API_KEY` | Optional. Without them the AI features say they are unavailable. |

4. Wait for the deploy to finish, then open `https://<your-service>.onrender.com/api/health`. It should show `{"status":"ok"}`.

**Speed.** Two choices here decide how fast the app feels:
- **Region.** Pick the Render region nearest your Atlas cluster (Atlas shows the cluster's region on its overview page). Each API request makes several database round trips, so a database on another continent slows every one. `render.yaml` says `singapore`, the nearest Render region to an Atlas cluster in Mumbai or Singapore; change it there before creating the service if your cluster is elsewhere.
- **Plan.** The free plan stops the API after 15 minutes without traffic; the next request then waits up to a minute while it starts. Public pages still open at once (they do not wait for the API), but sign-in and the coach list do wait. A paid instance stays on.

## 3. Web app (Vercel)

1. In `frontend/vercel.json`, replace `api.fitforge.dev` with the Render address (four places: two rewrites and two entries in `connect-src`).
2. In the Vercel project settings → Environment Variables: remove `VITE_API_URL` if it is set (the app then uses `/api` on its own domain), and keep `VITE_GOOGLE_CLIENT_ID`.
3. Merge to the branch Vercel deploys from (`main`). Vercel builds and publishes it.

Realtime (chat, notifications, live-session signalling) goes through the same Vercel rewrite and uses long-polling, because the session cookie belongs to the web app's domain. It works, with slightly more delay than a WebSocket. To get WebSockets, put the web app and the API on one custom domain (for example `app.example.com` and `api.example.com`), set `VITE_SOCKET_URL` to the API address in Vercel, and set `COOKIE_DOMAIN` to the parent domain (`example.com`) in Render.

## 4. After the first deploy

Check that responses are compressed: `curl -sI -H "Accept-Encoding: br, gzip" https://<your-site>/api/trainers` should show a `content-encoding` header. Both Vercel and Render compress by default; if neither does, add the `compression` middleware to the API.

Run both migrations once against the production database, from `backend/` on your computer. Each prints what it would change; add `-- --apply` to write. The second one must use the same `BANK_ENCRYPTION_KEY` as the API.

```bash
MONGODB_URI='<production connection string>' MIGRATION_CONFIRM=FitForge npm run migrate:subscriptions
MONGODB_URI='<production connection string>' BANK_ENCRYPTION_KEY='<the key set in Render>' MIGRATION_CONFIRM=FitForge npm run migrate:bank-details
```

Then:
- Delete the old demo accounts (`alex.member@`, `sarah.coach@`, `marcus.admin@` on `fitforge.dev`) or reset their passwords.
- In the Razorpay dashboard, add a webhook to `https://<your-service>.onrender.com/api/payment/webhook` for `payment.captured`, `order.paid` and `payment.failed`, using the `RAZORPAY_WEBHOOK_SECRET` value shown in Render.
- In Google Cloud Console, check the OAuth client lists the web app's address under Authorised JavaScript origins.
