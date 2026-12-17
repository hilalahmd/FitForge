# FitForge API reference (current backend)

Built only from the code on branch `upgrade/security-ux-hardening` (after commit `66e7154`). Sources: `backend/app.js`, `backend/modules/*/*.routes.js` and their controllers, `backend/middleware/*`, `backend/shared/security/*`, `backend/shared/http/errors.js`, `backend/socket/index.js`.
Where the code is ambiguous or looks wrong, the doc says so under **Note**. It does not guess.

---

## 1. Conventions

### 1.1 Transport

- Base path: `/api`. Every route below shows its full path.
- JSON in, JSON out. Body size limit: **100 kb**. Only `POST /api/food-ai/analyze-image`, `POST /api/transformation/analyze` and `POST /api/transformation/generate-image` accept up to **10 mb** (base64 images).
- Each response has an `X-Request-Id` header. The same id comes back as `requestId` in the body of a 500 error.
- `GET /` returns `{ message: 'FitForge API' }`. `GET /api/health` returns `200 { status: 'ok' }`, or `503 { status: 'degraded' }` when MongoDB is not connected. Both are public.
- Unknown route: `404 { success:false, message:'Route not found' }`.
- Outside production only, uploaded files are served from `/uploads/*` (local storage fallback when Cloudinary is not configured). File URLs returned by the API are either Cloudinary `https` URLs or `<base>/uploads/<name>`.

### 1.2 Session (cookie auth)

- The session is a JWT (HS256) in the **httpOnly cookie `jwt`** (`path=/`, `SameSite=lax` by default, or the `COOKIE_SAMESITE` env value; `Secure` in production or when SameSite is `none`). The frontend never reads it. Send requests with `credentials: 'include'` (fetch) or `withCredentials: true` (axios).
- It is set by `login`, `google`, `verify-otp` and `change-password`. `logout`, `logout-all` and `reset-password` clear it.
- Lifetime: **8 h** for `admin` and `manager`, **7 days** for everyone else.
- Each request reloads the account. The session stops working if the account is deleted, its password changed, "log out everywhere" was used (token version bump), it is suspended, or (users only) it is not email-verified.
- Accounts live in two collections: `User` (roles `user` = client, `trainer`, `wellness_coach`, `admin`) and `Manager` (role `manager`). Managers sign in through the same `POST /api/auth/login`.

### 1.3 CSRF header (required)

`csrf.js` runs on all of `/api`:
- If the request has an `Origin` header, it must be on the allowlist (`CORS_ORIGINS` / `FRONTEND_URL`). Otherwise: `403 { success:false, message:'Origin not allowed' }`.
- Every **POST, PUT, PATCH and DELETE** must send the header **`X-Requested-With: fetch`**. Otherwise: `403 { success:false, message:'Missing request header' }`.
- Only `POST /api/payment/webhook` is exempt.

### 1.4 Error shape

All errors use the same shape:

```json
{ "success": false, "message": "Human readable, safe to show", "code": "OPTIONAL_CODE", "errors": { "field.path": "message" }, "requestId": "uuid (500 only)" }
```

Extra keys show up on some errors (`userId`, `email`, `feature`, `requiredTier`, `currentTier`, `limitReached`, `retryAfter`, `canJoin`, `opensAt`). They are listed below.

| Status | `code` / marker | When |
|---|---|---|
| 400 | (none) + `errors` | zod validation failed. `message` = the first issue's message. `errors` = map of `path -> message` (one per path; path is `"body"`/`"query"`/`"params"` when the issue is on the whole object). Unknown keys are **stripped silently**, not rejected. |
| 400 | (none) | `Invalid characters in request`: a body or query key starts with `$`, contains NUL, or is `__proto__`/`constructor`/`prototype`. |
| 400 | (none) | `Request body is not valid JSON`, `Invalid value for <path>` (CastError), `Invalid file upload`, `Validation failed` + `errors` (mongoose validation, value is `'Invalid option'` or `'Invalid value'`). |
| 401 | `UNAUTHENTICATED` | No session or an invalid one (also when the user is unverified, deleted, or the token was revoked). The cookie is cleared. |
| 401 | `REAUTH_REQUIRED` | A `requireReauth` route was called without a valid re-auth cookie. See 1.5. |
| 401 | (none) | `Invalid email or password` (login). |
| 402 | `PLAN_REQUIRED` | `requireFeature(x)` failed. Extra keys: `feature`, `requiredTier` (`'wellness'` or `'personal_training'`), `currentTier`. The message is `Live sessions are part of the Personal Training plan.` for `live_sessions`, otherwise `This feature needs an active coaching plan.` |
| 402 | `PLAN_REQUIRED` | Chat `POST /api/chat/send` by a client without coach chat: `Coach chat needs an active coaching plan.` |
| 403 | `ACCOUNT_SUSPENDED` | Suspended account (any request through `protect`, plus login and Google sign-in). The cookie is cleared. |
| 403 | `EMAIL_UNVERIFIED` | Login of an unverified user. Extra keys: `userId`, `email`. Send the user to the OTP screen. |
| 403 | `TRAINER_SUSPENDED` | Login or Google sign-in of a coach whose Trainer profile is suspended. |
| 403 | `TRAINER_PROFILE_MISSING` | `requireApprovedTrainer`: the coach has not applied yet. |
| 403 | `TRAINER_PENDING` / `TRAINER_REJECTED` / `TRAINER_SUSPENDED` | `requireApprovedTrainer`: the application is not approved (`TRAINER_<status>`). |
| 403 | (none) | `Access denied: insufficient permissions` (`restrictTo` role check), `Coach account required` (`requireApprovedTrainer` with a non-coach role), and controller-level ownership errors. |
| 404 | `TRAINER_PROFILE_MISSING` | Only `GET /api/trainers/me/profile` when no application exists. |
| 404, 409 | (none) | Not found / conflict. Listed per route. |
| 413 | (none) | `Request is too large`, `File is too large`, `The image must be under N MB`. |
| 429 | (none) | Rate limiter (`{ success:false, message }` plus `RateLimit-*` draft-7 headers) or a used-up AI quota. |
| 429 | `limitReached: true` | Only `POST /api/food-ai/generate-diet` when the monthly diet allowance is used up (no `code`). |
| 429 | `retryAfter` (seconds) | Only `POST /api/auth/resend-otp` within 60 s of the last code. |
| 500 | `requestId` | Unexpected error: `message: 'Something went wrong. Please try again.'`. Exception: some progress handlers catch errors themselves and return `500 { success:false, message:'Server error …' }` **without** `requestId`. |
| 502 / 503 | (none) | Email could not be sent (502), or an AI/image provider is unavailable or not configured (503). |

### 1.5 Re-authentication flow

Destructive admin and manager actions use `requireReauth`. These routes are marked **requireReauth** below.
1. Call the action. If the password was not confirmed in the last 10 minutes, it returns `401 { code:'REAUTH_REQUIRED' }`.
2. Ask for the password and call `POST /api/auth/reauth { password }`. On success the httpOnly cookie `ff_reauth` is set for **10 minutes**: `{ success:true, message:'Confirmed', validForSeconds:600 }`. A wrong password returns `400 'Password is not correct'`.
3. Retry the original request. Within the 10 minutes, other requireReauth calls also pass. The re-auth cookie is tied to the account and its token version.

Note: `requireReauth` runs **before** body validation. An invalid body still gets `REAUTH_REQUIRED` first.

### 1.6 Roles and guards used below

- **public**: no session needed.
- **signed-in**: any valid session (`protect`), including managers unless a role list says otherwise.
- **roles: a, b**: `restrictTo(...)`. `user` means a client account.
- **approved coach**: `requireApprovedTrainer`. The role must be `trainer` or `wellness_coach` and the Trainer profile must be `approved`. This is checked on every request.
- **feature: x**: `requireFeature(x)`. It only gates role `user`. Every other role passes.
- **requireReauth**: see 1.5.

### 1.7 Plan features (`shared/security/plans.js`)

Clients (role `user`) have `subscriptionTier` = `free` | `wellness` | `personal_training`. A paid tier with `subscriptionExpiresAt` in the past counts as `free` (the "effective tier"). A paid tier with no expiry date keeps access (legacy accounts).

| Feature key | Tiers that have it | Gates |
|---|---|---|
| `coach_chat` | wellness, personal_training | `POST /api/chat/send` (checked in `canMessage`, returns 402 without a code) |
| `food_ai` | wellness, personal_training | `POST /api/food-ai/analyze-image`, `POST /api/food-ai/log`, `GET /api/food-ai/history` |
| `ai_assistant` | wellness, personal_training | all of `/api/ai/*` |
| `live_sessions` | personal_training | `GET /api/schedule/slots`, `POST /api/schedule/bookings`, joining a video room |

Free for every client: diet plan generator (with a monthly allowance), workout logger, progress, nutrition log.
A paid period is **30 days** (`SUBSCRIPTION_DAYS`). Renewing the same plan with the same coach extends from the later of now and the current expiry. Changing plan or coach starts a fresh 30 days.

### 1.8 AI quotas (`shared/security/quota.js`)

These are counted per user, per calendar day or month in the **user's time zone**. When a quota is used up the API returns 429 with `You have reached today's limit (N). It resets tomorrow.` or `You have used all N for this month.`. A failed provider call gives the unit back.

| Kind | Limit | Used by |
|---|---|---|
| `food_scan` | 25 / day | `POST /api/food-ai/analyze-image` |
| `ai_chat` | 60 / day | `POST /api/ai/chat` |
| `transform_analyze` | 5 / day | `POST /api/transformation/analyze` |
| `transform_image` | 3 / day | `POST /api/transformation/generate-image` (a cached result costs nothing) |
| `diet_free` | 3 / month | `POST /api/food-ai/generate-diet` when the effective tier is free |
| `diet_paid` | 30 / month | `POST /api/food-ai/generate-diet` on a paid tier |

### 1.9 Rate limits (`middleware/rateLimits.js`)

Limits marked "per user" are keyed by user id when signed in, otherwise by IP. The others are per IP. All return `429 { success:false, message }`.

| Limiter | Window / max | Applied to |
|---|---|---|
| global | 15 min / 600 per IP | all `/api` (not `/api/health`) |
| auth | 15 min / 20 | register, register-coach, login, google |
| password | 1 h / 8 | forgot-password, reset-password, change-password, reauth |
| otp | 15 min / 10 | verify-otp, resend-otp |
| chat (per user) | 1 min / 30 | `POST /api/chat/send` |
| report (per user) | 1 h / 10 | `POST /api/reports` |
| review (per user) | 1 h / 10 | `POST /api/trainers/:id/review` |
| booking (per user) | 1 h / 30 | `POST /api/schedule/bookings` |
| payout (per user) | 1 h / 5 | `POST /api/payouts/request` |
| upload (per user) | 1 h / 30 | avatar, coach application/resubmit/profile |
| payment (per user) | 15 min / 30 | payment create-order / verify (client and coach) |
| ai (per user) | 15 min / 20 | generate-diet, analyze-image, all `/api/transformation/*`, `POST /api/ai/chat` |
| write (per user) | 15 min / 200 | many write routes (marked "write-limited") |

### 1.10 Field notation

- `string(a–b)` = a "text" field: control characters are removed, then it is trimmed, then the length is checked (min `a`, max `b`). `string(≤b)` means min 0.
- `number` fields use `z.coerce.number()`, so numeric strings are accepted. Ranges are inclusive. `int` = whole number.
- `objectId` = 24 hex characters.
- `isoDate` = `YYYY-MM-DD`.
- `timeZone` = a valid IANA name such as `Asia/Kolkata` (max 64).
- `email` = trimmed, lower-cased, max 254, valid email.
- `password` (new passwords) = 8–128 characters with at least one upper-case letter, one lower-case letter and one digit.
- Fields are required unless marked `?` (optional). `= x` is the default.

### 1.11 Uploads (`middleware/upload.js`)

- multipart/form-data through multer (memory). Limits: **5 MB per file**, max 6 files, max 40 fields, 16 KB per text field.
- The declared type must be JPEG, PNG, WebP or PDF. Then the **real type is detected from the bytes** and checked against the allow-list for that field:
  - image fields (`IMAGE_TYPES`): `image/jpeg`, `image/png`, `image/webp`
  - document fields (`DOCUMENT_TYPES`): the image types plus `application/pdf`
- A file in a field the route does not expect returns `400 Unexpected file field: <name>`. Wrong content returns `400 <field>: the file content is not an allowed type (JPEG, PNG, WEBP)`.
- Base64 image routes take a **data URI**: `data:image/(jpeg|png|webp);base64,...`. The bytes are checked too.

### 1.12 Time

Instants are UTC ISO strings. "Calendar days" (nutrition `date`, slot `date`, progress `date`) are `YYYY-MM-DD` in the user's `timezone` (default `Asia/Kolkata`).

### 1.13 The session user object (`sessionUser`)

Returned by login, google, verify-otp, `GET /api/auth/me` and payment verify, and used as the base of the profile responses.

For `User` accounts:
```text
{ _id, name, email, role: 'user'|'trainer'|'wellness_coach'|'admin', avatar, status: 'active'|'suspended',
  authProvider: 'password'|'google', subscriptionTier (effective tier), subscriptionExpiresAt|null,
  timezone, notificationPrefs: { push, email, sessionReminders, messages }, bodyMetrics: {...},
  preferredLanguage, country,
  assignedTrainer: null | { _id (Trainer id), name, role, trainerUserId (coach's User id), profilePhoto|null },
  trainerStatus: null | 'incomplete'|'pending'|'approved'|'rejected'|'suspended',   // coaches only, else null
  rejectionReason: null | string }                                                   // only when trainerStatus='rejected'
```
For managers: `{ _id, name, email, role:'manager', status }`.

---

## 2. Routes by module (mount order)

### 2.1 Auth: `/api/auth`

#### POST `/api/auth/register`
- Access: public. Limiter: auth.
- Body: `name string(2–60)`, `email`, `password` (rule), `timezone? timeZone`.
- Creates an **unverified client** (`role:'user'`) and emails a 6-digit OTP (valid 10 min).
- 201 `{ success, message:'We sent a 6-digit code to your email', userId, email }`.
- Errors: 409 when the email is already verified. 403 `This email cannot be registered` when an unverified record is admin/manager. 429 when a code was sent less than 60 s ago. 502 when the email could not be sent. Re-registering an **unverified** email replaces the earlier name, password and role.

#### POST `/api/auth/register-coach`
- Same as register, plus `role: 'trainer' | 'wellness_coach'` (required). It creates an unverified coach user. The coach application itself is `POST /api/trainers/complete-registration`, after verification.

#### POST `/api/auth/verify-otp`
- Access: public. Limiter: otp.
- Body: `userId? objectId`, `email? email` (at least one is required; the error path is `email`), `otp` = exactly 6 digits.
- 200 `{ success, message:'Email verified', user: <sessionUser> }`. **Sets the session cookie.**
- Errors: 400 `That code is not valid…`, 400 `This code has expired…`. After 5 wrong codes, 429 (locked for 15 min, and the code is discarded).

#### POST `/api/auth/resend-otp`
- Access: public. Limiter: otp.
- Body: `userId?`, `email?` (at least one).
- 200 `{ success:true, message:'If that account is waiting for verification, a new code is on its way.' }`. This answer is the same whether or not the account exists.
- 429 `{ success:false, message:'Please wait Ns…', retryAfter:N }` within 60 s. 502 when the email failed.

#### POST `/api/auth/login`
- Access: public. Limiter: auth.
- Body: `email`, `password string(1–128)` (not checked against the password rule).
- Looks in Users first, then Managers.
- 200 `{ success, message:'Login successful', user: <sessionUser> }`. Sets the cookie.
- Errors: 401 `Invalid email or password`. After 5 failures the account is locked for 15 min (429 `Too many failed attempts…`). 403 `ACCOUNT_SUSPENDED`. 403 `EMAIL_UNVERIFIED` (+`userId`, `email`). 403 `TRAINER_SUSPENDED`.
- Note: coaches whose application is pending or rejected **can** log in. Check `user.trainerStatus`.

#### POST `/api/auth/google`
- Access: public. Limiter: auth.
- Body: `credential string(20–4096)` (the Google ID token).
- Creates a client (`role:'user'`, `authProvider:'google'`) if the email is new. If the email belongs to an unverified account, that account is taken over: its password is replaced and old sessions are revoked.
- 200 `{ success, message:'Signed in with Google', user }`. Sets the cookie.
- Errors: 503 when `GOOGLE_CLIENT_ID` is not configured. 401 for a bad token or an unverified Google email. 403 `Staff accounts must sign in with their password` (manager email). 403 for admin accounts. 403 `ACCOUNT_SUSPENDED`. 403 `TRAINER_SUSPENDED`.

#### POST `/api/auth/logout`
- Access: public (no `protect`). Clears `jwt` and `ff_reauth`. 200 `{ success, message:'Logged out' }`.

#### POST `/api/auth/logout-all`
- Access: signed-in. Bumps the token version (ends every session, this one included) and clears the cookies. 200 `{ success, message:'Signed out on all devices' }`.
- Note: open Socket.IO connections are **not** disconnected by this call (see section 3.6).

#### GET `/api/auth/me`
- Access: signed-in (managers too). 200 `{ success, user: <sessionUser> }`. For users it also updates `lastActive`, at most once every 5 min.

#### POST `/api/auth/forgot-password`
- Access: public. Limiter: password. Body: `email`.
- 200 `{ success:true, message:'If an account exists for that email, a reset link is on its way.' }`. It always answers this way.
- The emailed link is `<FRONTEND_URL>/auth/reset-password?token=<64 hex>` and is valid for 30 min. Manager accounts are not looked up, so managers cannot reset this way.

#### POST `/api/auth/reset-password`
- Access: public. Limiter: password.
- Body: `token` = 64 hex characters (error `Invalid or expired reset link`), `password` (rule).
- 200 `{ success, message:'Password updated. Please log in with your new password.' }`. All sessions are revoked and the cookie is cleared. The account is also marked verified.
- 400 `This reset link is invalid or has expired…`.

#### POST `/api/auth/change-password`
- Access: signed-in. Limiter: password.
- Body: `currentPassword string(1–128)`, `newPassword` (rule, must differ from `currentPassword`; error path `newPassword`).
- 200 `{ success, message:'Password changed. Other devices were signed out.' }`. This device gets a fresh cookie.
- 400 `Your current password is not correct` with `errors.currentPassword`.

#### POST `/api/auth/reauth`
- Access: signed-in. Limiter: password. Body: `password string(1–128)`.
- 200 `{ success, message:'Confirmed', validForSeconds:600 }` and sets the `ff_reauth` cookie. 400 `Password is not correct`.

---

### 2.2 Users: `/api/users`

All routes need a session. "user accounts" = roles `user`, `trainer`, `wellness_coach`, `admin` (managers get 403 and should use `/api/auth/me`).

**Profile response** (used by every write below and by GET profile):
```text
{ success, message?, user: { ...<sessionUser>, bio, languagesSpoken: string[], measurements: {neck,waist,navel,arm,wrist,hip,thigh},
                             weightHistory: [{ _id, date, weight }] (last 120), createdAt } }
```

#### GET `/api/users/profile`
- Access: user accounts. 200 profile response.

#### PUT `/api/users/profile`
- Access: user accounts. Write-limited.
- Body (all optional): `name string(2–60)`, `bio string(≤500)`, `preferredLanguage string(≤30)`, `languagesSpoken string(1–30)[] (max 10)`, `country string(≤60)`, `timezone timeZone`.
- 200 profile response, `message:'Profile updated'`.

#### PUT `/api/users/notification-prefs`
- Access: user accounts. Body (all optional booleans): `push`, `email`, `sessionReminders`, `messages`.
- 200 profile response, `message:'Notification settings saved'`.

#### PUT `/api/users/body-metrics`
- Access: user accounts. Write-limited.
- Body:
  - `bodyMetrics?`: `height?` 50–260, `weight?` 20–400, `goalWeight?` 20–400, `age?` 13–110, `calorieTarget?` 800–8000 (all numbers or `null`), `gender? 'male'|'female'|'other'|null`, `activityLevel? string(≤40)|null`, `goal? string(≤60)|null`.
  - `measurements?`: `neck?` 10–100, `waist?` 30–250, `navel?` 30–250, `arm?` 10–100, `wrist?` 5–40, `hip?` 30–250, `thigh?` 20–150 (number or `null`).
- Behaviour: it merges. Fields not sent are kept, and `null` removes a field. A truthy `bodyMetrics.weight` also adds a `weightHistory` entry.
- 200 profile response, `message:'Body metrics updated'`.

#### POST `/api/users/weight`
- Access: user accounts. Write-limited. Body: `weight number 20–400`.
- Sets `bodyMetrics.weight` and adds to the history (keeps the last 365).
- 200 `{ success, message:'Weight logged', weightHistory: [{ _id, date, weight }] }`.

#### POST `/api/users/avatar`
- Access: user accounts. Limiter: upload. **multipart**, file field **`avatar`** (image: JPEG/PNG/WebP, ≤5 MB).
- 200 profile response, `message:'Photo updated'`. 400 `Choose an image to upload` when no file is sent.

#### GET `/api/users/:id`
- Access: signed-in (managers included). Params: `id objectId`.
- The caller must be the account itself, staff (admin or manager), or the **approved coach the client is assigned to**. Otherwise 403 `You cannot view this account`.
- 200 `{ success, data }`:
  - self or staff: `{ _id, name, email, avatar, role, subscriptionTier (raw, not the effective tier), subscriptionExpiresAt, bodyMetrics, createdAt }`
  - coach: `{ _id, name, avatar, bodyMetrics, createdAt }`
- 404 `User not found`.

---

### 2.3 Trainers (coaches): `/api/trainers`

**Public coach shape (`publicTrainer`):**
```text
{ _id (Trainer id), userId (coach's User id), name, avatar, profilePhoto, role: 'trainer'|'wellness_coach', bio,
  specialties: string[], languagesSpoken: string[], experience,
  pricing: { wellnessMonthly (>= 999), personalTrainingMonthly (>= 2499, or null for wellness coaches) },
  plans: ['wellness','personal_training'] (trainer) | ['wellness'] (wellness coach),
  rating: number (1 decimal) | null (no reviews), reviewCount, memberSince }
```

**Multipart list fields** (`specialties`, `languagesSpoken`): send either one comma-separated string (`"Yoga, HIIT"`) or the same field repeated. Values are trimmed and de-duplicated.

**Profile fields** (`profileFields`, all optional unless stated otherwise):
- `bio string(≤1500)`
- `specialties` list (max 12 items, each 1–40)
- `languagesSpoken` list (max 10 items, each 1–30)
- `experience int 0–60`
- `wellnessPrice int 0–100000`
- `personalPrice int 0–100000` (INR per month)

#### GET `/api/trainers`
- Access: public. Lists approved coaches whose user account is active.
- Query:
  - `type? 'wellness'|'trainer'`
  - `tag? string(≤40)` (exact specialty)
  - `search? string(≤80)` (case-insensitive match on name or specialty)
  - `language? string(≤30)` (exact)
  - `rating? number 0–5` (minimum average; `0` is ignored)
  - `priceSort? 'asc'|'desc'` (by effective price: wellness price for wellness coaches, PT price for trainers)
  - `page int 1–1000 = 1`, `limit int 1–50 = 24`
- Default sort: `reviewCount` descending, then `rating` descending.
- 200 `{ success, data: [publicTrainer], total, page, pages }`.

#### GET `/api/trainers/me/profile`
- Access: roles `trainer`, `wellness_coach` (any application state).
- 200 `{ success, data: { ...publicTrainer, email, status: 'pending'|'approved'|'rejected'|'suspended', rejectionReason (only when rejected, else ''), suspensionReason (only when suspended, else ''), certifications: string[] (URLs), rawPricing: { wellnessMonthly, personalTrainingMonthly }, subscriptionExpiresAt|null, createdAt } }`.
- 404 `{ success:false, code:'TRAINER_PROFILE_MISSING', message:'You have not applied yet' }`.

#### POST `/api/trainers/complete-registration`
- Access: roles `trainer`, `wellness_coach`. Limiter: upload. **multipart**.
- Files: `profilePhoto` (max 1, image), `certifications` (max 5, image or PDF, **at least 1 required**).
- Text fields: profile fields, except `bio string(30–1500)` is required and `specialties` is required with at least 1 item (`Add at least one specialty`).
- If a price is not sent, it defaults to the platform minimum (wellness 999, PT 2499). For a wellness coach the PT price is always 0.
- 201 `{ success, message:'Application submitted. We will review it shortly.', trainer: { _id, status:'pending' } }`.
- Errors: 409 `You have already applied`. 400 `Upload at least one certificate` (`errors.certifications`).

#### PUT `/api/trainers/resubmit`
- Access: roles `trainer`, `wellness_coach`. Limiter: upload. **multipart**, same files (all optional; new certifications **replace** the old list), text fields = profile fields (all optional).
- Only works when the application status is `rejected`. It goes back to `pending`.
- 200 `{ success, message:'Application resubmitted…', trainer: { _id, status:'pending' } }`.
- Errors: 404 `Application not found`. 409 `Only applications that need changes can be resubmitted`.

#### GET `/api/trainers/clients`
- Access: approved coach.
- 200 `{ success, clients: [{ _id, name, avatar, bodyMetrics, subscriptionTier, subscriptionExpiresAt, lastActive, createdAt, activeTier }] }`. **The key is `clients`, not `data`.**

#### GET `/api/trainers/dashboard-stats`
- Access: approved coach.
- 200:
```text
{ success, stats: { activeClients, unreadMessages, upcomingSessions,
    upcomingSessionsList: [{ slotId, client (name), startTime, endTime, timezone }] (max 3; always [] for wellness coaches),
    earnings (net this calendar month, UTC), balance,
    recentMessages: [Message with senderId populated { _id, name, avatar }] (3 latest received) } }
```

#### GET `/api/trainers/unread-messages`
- Access: approved coach.
- 200 `{ success, unreadMessages: [Message + senderId { _id, name, avatar }] }` (max 100, newest first).

#### GET `/api/trainers/earnings`
- Access: approved coach.
- 200:
```text
{ success,
  earningsData: { thisMonth, totalEarned, available, withdrawn, pendingPayout, commissionRate: 0.05,
                  history: [{ month: 'Dec 2026', sales, gross, net }] (last 12 months) },
  subscription: { isActive (true if no expiry or expiry in future), expiresAt|null, status (trainer status) } }
```

#### PUT `/api/trainers/profile`
- Access: approved coach. Limiter: upload. **multipart**: optional file `profilePhoto` (image), plus profile fields (all optional).
- 200 `{ success, message:'Profile updated', trainer: <same shape as GET /me/profile data> }`.

#### GET `/api/trainers/:id`
- Access: public. Params: `id objectId` (the **Trainer** id).
- 200 `{ success, data: { ...publicTrainer, activeClients, reviews: [{ rating, comment, date, clientName (first name), clientAvatar }] (last 50, newest first) } }`.
- 404 `Coach not found` (not approved, or user inactive).

#### POST `/api/trainers/:id/review`
- Access: roles `user`. Limiter: review.
- Params: `id` (Trainer id). Body: `rating int 1–5`, `comment string(≤1000) = ''`.
- The caller must currently be assigned to this coach, or have a successful payment with them. One review per client.
- 201 `{ success, message:'Thanks for your review', rating, reviewCount }`.
- Errors: 404 `Coach not found`. 403 `You can review a coach after training with them`. 409 `You have already reviewed this coach`.

---

### 2.4 Admin: `/api/admin`

All routes need a session. "staff" = roles `admin`, `manager`.

#### GET `/api/admin/trainers`
- Access: staff. Query: `status? 'pending'|'approved'|'rejected'|'suspended'`.
- 200 `{ success, data: [Trainer doc without earnings and reviews, userId populated { _id, name, email, avatar, status }] }` (max 500, newest first). Trainer doc fields: `_id, userId, name, email, role, bio, specialties, languagesSpoken, certifications, profilePhoto, experience, status, rejectionReason, reason (suspension), approvedBy, approvedAt, subscriptionExpiresAt, reviewedBy, reviewedAt, suspendedBy, suspendedAt, pricing, rating, reviewCount, createdAt, updatedAt`.

#### PUT `/api/admin/trainers/:id/approve`
- Access: staff. Params: `id` (Trainer id). No body.
- Allowed from `pending` or `rejected`. Gives a 30-day free platform trial (`subscriptionExpiresAt`), writes an audit entry and creates a Notification for the coach (no socket event).
- 200 `{ success, message:'Coach approved', trainer: <Trainer doc, userId populated { _id, name, email }> }`.
- 404 / 409 `This application is not waiting for review`.

#### PUT `/api/admin/trainers/:id/reject`
- Access: staff, **requireReauth**. Body: `reason string(3–500)`.
- Only from `pending`. Creates a Notification with link `/trainer/resubmit`.
- 200 `{ success, message:'Application rejected', trainer }`. 409 `Only pending applications can be rejected`.

#### PUT `/api/admin/trainers/:id/suspend`
- Access: staff, **requireReauth**. Body: `reason string(3–500)`.
- Only from `approved`. **Disconnects the coach's live sockets.**
- 200 `{ success, message:'Coach suspended', trainer }`. 409 `Only approved coaches can be suspended`.

#### PUT `/api/admin/trainers/:id/reinstate`
- Access: staff. Body: `reason? string(≤500)`.
- Only from `suspended`, back to `approved`. Creates a Notification.
- 200 `{ success, message:'Coach reinstated', trainer }`. 409 otherwise.

#### GET `/api/admin/users`
- Access: staff.
- Query: `page int 1–10000 = 1`, `limit int 1–100 = 20`, `search? string(≤100)` (name or email, case-insensitive), `role? 'user'|'trainer'|'wellness_coach'|'admin'`, `status? 'active'|'suspended'`.
- Without `role`, admins are excluded. A manager asking for `role=admin` gets an empty list.
- 200 `{ success, data: [{ _id, name, email, role, status, avatar, subscriptionTier, subscriptionExpiresAt, assignedTrainer, isVerified, lastActive, createdAt, authProvider, activeTier }], pagination: { currentPage, totalPages, totalRecords, limit } }`.

#### PUT `/api/admin/users/:id/suspend`
- Access: staff, **requireReauth**. Body: `reason string(3–500)`.
- Rules: nobody can act on their own account (403). Managers cannot act on admins (403 `Only another admin can change an admin account`). The last active admin cannot be suspended (403).
- Revokes all sessions and disconnects sockets.
- 200 `{ success, message:'Account suspended', user: { _id, status:'suspended' } }`. 409 `already suspended`. 404.

#### PUT `/api/admin/users/:id/activate`
- Access: staff. Body: `reason? string(≤500)`. Same target rules.
- 200 `{ success, message:'Account reactivated', user: { _id, status:'active' } }`. 409 `already active`.

#### DELETE `/api/admin/users/:id`
- Access: roles `admin`, **requireReauth**. **This DELETE has a JSON body:** `reason string(3–500)` (required).
- Same target rules. For coaches it is refused when there is a pending payout or an unpaid balance (409 with a message).
- Deletes the account and its data, and disconnects sockets.
- 200 `{ success, message:'Account deleted', removed: { messages, conversations, workouts, diets, plans, progressLogs, workoutLogs, customExercises, mealLogs, nutritionLogs, notifications, aiChats, reportsFiled, bookings, slots, clientsUnassigned?, reportsAbout?, trainerProfile? } }` (counts).

#### GET `/api/admin/dashboard`
- Access: roles `admin`.
- 200 `{ success, totalUsers, activeTrainers, pendingTrainers, pendingPayouts, monthlyRevenue, subscriptionRevenue, commissionRevenue, grossVolume, recentRegistrations: [{ _id, name, role, createdAt, status }] }`. These are flat keys, not nested. The month is UTC. Revenue = the platform fee from client plans plus the full coach platform subscriptions.

#### GET `/api/admin/revenue`
- Access: roles `admin`.
- 200:
```text
{ success,
  stats: { grossRevenue, platformCommission, trainerPayouts, netRevenue (= platformCommission) },
  reports: [{ month: 'Dec 2026', sub (count of platform subscriptions), wRev, ptRev, total, comm, net }] (last 24 months),
  transactions: [{ _id, user: { _id, name, avatar }, trainer: { _id, userId: { _id, name, avatar } } | null, planTier, amount, platformFee, createdAt }] (200 latest) }
```

#### GET `/api/admin/audit-logs`
- Access: roles `admin`.
- Query:
  - `page = 1`, `limit int 1–100 = 50`
  - `action?`: one of `SUSPEND_USER, ACTIVATE_USER, DELETE_USER, APPROVE_TRAINER, REJECT_TRAINER, SUSPEND_TRAINER, REINSTATE_TRAINER, RESOLVE_REPORT, DISMISS_REPORT, CREATE_MANAGER, UPDATE_MANAGER, SUSPEND_MANAGER, ACTIVATE_MANAGER, DELETE_MANAGER, APPROVE_PAYOUT, REJECT_PAYOUT, VIEW_BANK_DETAILS, NOTIFY_TRAINER`
  - `actorRole? 'admin'|'manager'`
  - `from? isoDate`, `to? isoDate` (inclusive, UTC day)
- 200 `{ success, data: [{ _id, action, actor: { _id|null, name, email, role }, target: { model, id, label }, details, createdAt }], total, page, pages }`.

---

### 2.5 Managers: `/api/managers`

All routes need a session. "staff" = `admin`, `manager`.

#### GET `/api/managers/dashboard`
- Access: staff.
- 200 `{ success, pendingReportsCount, recentReports: [Report + reporter { _id, name, avatar } + reportedTrainer { _id, role, userId: { _id, name, avatar } }] (5), inactiveUsers: [{ _id, name, email, lastActive, status }] (clients inactive for over 10 days, max 20), trainerStats: { pending, approved, rejected, suspended } }`.

#### POST `/api/managers/notify`
- Access: staff. Body: `userId objectId`, `title string(2–100)`, `body string(2–1000)`.
- The target must be a client or coach. Creates a Notification (`type:'system'`), **emits socket `receive_notification`** to that user, and writes an audit entry.
- 200 `{ success, message:'Notification sent', notification: <Notification doc> }`. 404 `User not found`.

#### GET `/api/managers/trainers`
- Access: staff. Lists approved and suspended coaches.
- 200 `{ success, data: [{ _id, userId: { _id, name, email, avatar, lastActive }, role, status, specialties, rating, reviewCount, experience, profilePhoto, createdAt, approvedAt, activeClientsCount }] }`.

#### GET `/api/managers/trainers/:id/monitor`
- Access: staff. Params: `id` (Trainer id).
- 200 `{ success, trainer: { _id, userId: { _id, name, email, avatar, lastActive, createdAt }, role, status, specialties, rating, reviewCount, experience, profilePhoto, createdAt, approvedAt, reason }, auditLogs: [{ _id, action, actorName, actorRole, details, createdAt }] (50), stats: { activeClients, reports, slots: { open?, full?, cancelled? }, bookings: { pending?, accepted?, rejected?, cancelled? }, acceptanceRate: number(%)|null } }`.
- 404 `Coach not found`.

#### GET `/api/managers`
- Access: roles `admin`. 200 `{ success, data: [{ _id, name, email, role:'manager', status, createdAt, updatedAt }] }`.

#### POST `/api/managers`
- Access: roles `admin`, **requireReauth**. Body: `name string(2–80)`, `email`, `password` (rule).
- 201 `{ success, message:'Manager created', manager: <manager shape> }`. 409 when the email exists in Users or Managers.

#### PUT `/api/managers/:id`
- Access: roles `admin`, **requireReauth**. Body (all optional): `name string(2–80)`, `status 'active'|'suspended'`, `password` (password rule; admin-set reset), `reason string(≤500)` (audit only).
- Suspending or setting a password revokes the manager's sessions and disconnects their sockets.
- 200 `{ success, message:'Manager updated' | 'Nothing to change', manager }`. 404.

#### DELETE `/api/managers/:id`
- Access: roles `admin`, **requireReauth**. Body (optional JSON): `reason? string(≤500)`.
- 200 `{ success, message:'Manager deleted' }`. 404.

---

### 2.6 Notifications: `/api/notifications`

All routes need a session (any role).

Notification doc: `{ _id, user, title, message, type: 'payment'|'system'|'booking'|'general', isRead, link?, createdAt, updatedAt }`.

#### GET `/api/notifications`
- Query: `limit int 1–100 = 50`.
- 200 `{ success, notifications: [Notification] (newest first), unreadCount }`.

#### PUT `/api/notifications/read-all`
- 200 `{ success, message:'All notifications marked as read' }`.

#### PUT `/api/notifications/:id/read`
- 200 `{ success, notification }`. 404 `Notification not found` (also when the notification belongs to someone else).

---

### 2.7 Reports: `/api/reports`

#### POST `/api/reports`
- Access: roles `user`. Limiter: report.
- Body: `reportedTrainer objectId` (Trainer id), `reason` one of `'Unprofessional behavior' | 'Inappropriate language or content' | 'Not responding or late' | 'Spam or advertising' | 'Other'`, `details string(10–2000)`.
- The caller must be assigned to this coach now, or have paid them before.
- 201 `{ success, message:'Report sent. Our team will review it.', data: { _id, status:'pending' } }`.
- Errors: 404 `Coach not found`. 403 `You can report a coach you have trained with`. 409 when a pending report on this coach already exists.

#### GET `/api/reports`
- Access: roles `admin`, `manager`. Query: `status? 'pending'|'resolved'|'dismissed'`.
- 200 `{ success, data: [Report + reporter { _id, name, email, avatar } + reportedTrainer { _id, role, status, userId: { _id, name, email, avatar, status } }] }` (max 500). Report fields: `_id, reporter, reportedTrainer, reason, details, status, resolutionNote, resolvedAt, resolvedByName, createdAt, updatedAt`.

#### PUT `/api/reports/:id/resolve`
- Access: roles `admin`, `manager`. Body: `status 'resolved'|'dismissed' = 'resolved'`, `note string(3–1000)` (required).
- 200 `{ success, message:'Report resolved' | 'Report dismissed', data: <Report> }`. 409 `This report has already been closed`. 404.

---

### 2.8 Food AI: `/api/food-ai`

All routes: signed-in, **roles `user` only**.

#### POST `/api/food-ai/generate-diet`
- Access: any client (free tier included). Limiter: ai. Quota: `diet_free` (3/month) or `diet_paid` (30/month).
- Body:
  - `gender 'Male'|'Female'|'Other'`, `age number 13–100`, `height number 100–250` (cm), `weight number 25–300` (kg)
  - `country string(2–50)`, `goal 'gain'|'loss'|'maintain'`, `dietPref string(2–40)`
  - `measurements?`: `{ neck? 20–70, waist? 40–200, navel? 40–200, arm? 15–70, wrist? 10–30, hip? 50–200, thigh? 25–110 }`
- Side effect: saves `country`, `bodyMetrics.{height,weight,age,gender(lower-case),goal,calorieTarget}` and the positive measurements on the user.
- 200:
```text
{ success, dietPlan: { dailyCalorieTarget, macros: { protein, carbs, fat }, estimatedBodyFatPercent|null, bodyFatNote|null,
                       days: [{ day: 'Day 1', meals: [{ name, time, items, calories, protein, carbs, fat }] }] (1–7, usually 7),
                       closingNote },
  generationsRemaining, monthlyLimit }
```
- If Gemini fails, a locally computed plan with the same shape is returned instead.
- 429 `{ success:false, limitReached:true, message }` when the monthly allowance is used up.

#### GET `/api/food-ai/quota`
- Access: any client.
- 200 `{ success, foodScan: { used, limit, remaining }, dietPlans: { used, limit, remaining } }`. `dietPlans` is the free or paid allowance, depending on the effective tier.

#### POST `/api/food-ai/analyze-image`
- Access: client, **feature: food_ai**. Limiter: ai. Quota: `food_scan` 25/day. 10 mb body allowed.
- Body: `imageBase64` = data URI string (≤6 MB of characters; decoded image ≤4 MB, otherwise 413).
- 200 for food: `{ success, analysis: { name, calories (int), macros: { protein, carbs, fat } }, scanId, imageUrl|null, quota: { used, limit, remaining } }`.
- 200 for not-food: `{ success, analysis: { name:'Not food', calories:0, macros:{…0} }, notFood: true }` (no `scanId`; the quota unit is still used).
- 503 when not configured or the analysis failed (the quota unit is given back).

#### POST `/api/food-ai/log`
- Access: client, **feature: food_ai**. Write-limited.
- Body: `name string(1–100)`, `calories number 0–5000`, `macros { protein 0–500, carbs 0–1000, fat 0–500 }` (all three required), `scanId? objectId` (attaches the scan's photo), `mealSlot? 'Breakfast'|'Lunch'|'Dinner'|'Snacks'`.
- Also adds the item to today's nutrition log, in the slot (default: chosen from the hour in the user's time zone).
- 201 `{ success, data: <MealLog { _id, userId, name, calories, macros, imageUrl, loggedAt, createdAt, updatedAt }>, slot, date (YYYY-MM-DD) }`.
- 404 `That scan has expired…` when the `scanId` is unknown.

#### GET `/api/food-ai/history`
- Access: client, **feature: food_ai**. Query: `date? isoDate` (a day in the user's time zone).
- 200 `{ success, data: [MealLog] }` (max 200, newest first).

---

### 2.9 Transformation (physique preview): `/api/transformation`

All routes: signed-in, **roles `user`**, limiter ai, 10 mb body. There is **no** plan feature gate.

#### POST `/api/transformation/analyze`
- Quota: `transform_analyze` 5/day.
- Body: `image` = data URI (≤9 MB of characters; decoded ≤6 MB), `goal 'Lose Fat'|'Build Muscle'|'Both'`, `consent` must be the literal boolean `true` (error `Please confirm you agree to the photo being analysed`).
- 200 `{ success, runId, analysis: { currentAnalysis: { estimatedBodyFat, bodyType, visibleStrengths, keyAreas }, timelines: { threeMonths|sixMonths|oneYear: { projectedBodyFat, keyChanges, label: '3 Months'|'6 Months'|'1 Year' } } } }`.
- Errors: 422 when no full body was detected. 503 when unavailable (quota unit given back).

#### POST `/api/transformation/generate-image`
- Quota: `transform_image` 3/day (not used when the result is cached).
- Body: `runId objectId` (from analyze), `timeline 'threeMonths'|'sixMonths'|'oneYear'`, `image` = data URI (same limits; required even when the result is cached).
- 200 `{ success, imageUrl: 'data:image/jpeg;base64,…' }`, or `{ success, imageUrl, cached: true }` (the server keeps it in memory for 30 min per run and timeline).
- Errors: 404 `This preview has expired…`. 503.

---

### 2.10 Workouts and plans: `/api/workouts`

All routes need a session. "coach" = roles `trainer`, `wellness_coach` + approved coach. "client" = roles `user`.

**Shared schemas:**
- `exercise`: `{ _id? objectId, name string(1–80), sets: string(1–40) | int 1–20 (stored as a string), weight? string(≤40) }`
- `meal`: `{ _id? objectId, name string(1–60), foods string(1–500), calories 0–5000 = 0, protein 0–500 = 0, carbs 0–1000 = 0, fat 0–500 = 0 }`
- workout day: `{ title string(1–80), dayNumber int 1–90, exercises: exercise[] (max 30) = [] }`
- diet day: `{ title string(1–80), dayNumber int 1–90, meals: meal[] (max 30) = [] }`
- plan fields:
  - `title string(2–120)`
  - `description? string(≤2000)`
  - `type 'workout'|'diet'|'hybrid'` (not case-sensitive)
  - `startDate date` (anything `new Date()` accepts)
  - `endDate? date`
  - `nutritionTargets? { calories? 0–10000, protein? 0–1000, carbs? 0–2000, fat? 0–1000 }`
  - `workouts? workoutDay[] (max 90, unique dayNumber)`, `diets? dietDay[] (max 90, unique dayNumber)`

**Docs returned:**
- Plan: `{ _id, trainerId, clientId, title, description, type: 'workout'|'diet'|'hybrid'|'custom', nutritionTargets, startDate, endDate, isActive, createdAt, updatedAt }`
- Workout: `{ _id, planId, clientId, title, dayNumber, exercises: [{ _id, name, sets, weight, isCompleted }], isCompleted }`
- Diet: `{ _id, planId, clientId, title, dayNumber, meals: [{ _id, name, foods, calories, protein, carbs, fat, isCompleted }] }`

#### POST `/api/workouts/plan`
- Access: coach. Write-limited. Body: `clientId objectId` + plan fields.
- The client must be assigned to this coach. The new plan becomes active, and the client's earlier active plans are deactivated.
- 201 `{ success, message:'Plan created', planId }`. 403 `You can only create plans for your own clients`.

#### PUT `/api/workouts/plan/:planId`
- Access: coach. Write-limited. Body: plan fields, all optional (no `clientId`). `endDate: null` and `nutritionTargets: null` clear those fields.
- When `workouts` or `diets` is sent, that list **replaces** the days. A day is matched by `dayNumber`; days not in the list are deleted. Items keep `isCompleted` when matched by `_id` or by name (case-insensitive).
- 200 `{ success, message:'Plan updated', planId }`. Errors: 404 `Plan not found` (not this coach's plan). 403 `This client is no longer assigned to you`.

#### GET `/api/workouts/plan/by-id/:planId`
- Access: coach. 200 `{ success, data: { plan, client: { _id, name, avatar, bodyMetrics }, workouts: [Workout], diets: [Diet] } }` (sorted by dayNumber). 404 / 403 as above.

#### GET `/api/workouts/plan/:clientId`
- Access: coach. Returns the client's active plan.
- 200 `{ success, data: { plan, workouts, diets } | null, client: { _id, name, avatar, bodyMetrics } }`. 403 `This client is not assigned to you`.

#### GET `/api/workouts/my-assigned-plans`
- Access: coach. 200 `{ success, plans: [Plan + clientId { _id, name, avatar }] }` (type `workout` or `hybrid`, all of this coach's plans active or not, max 500).

#### GET `/api/workouts/my-assigned-diet-plans`
- Access: coach. Same shape, type `diet` or `hybrid`.

#### POST `/api/workouts/custom-day`
- Access: client. Write-limited. Body: `title string(1–80)`, `dayNumber? int 1–90` (default: current day count + 1), `exercises: exercise[] (1–30)`.
- If the client has no active plan, it creates a self-directed `type:'custom'` plan. A plan can have at most 60 days (403 after that).
- 201 `{ success, workout: <Workout> }`.

#### GET `/api/workouts/today`
- Access: client.
- 200 `{ success, data: Workout|null (first incomplete day), diet: Diet|null, plan: Plan|null }`. With no active plan, all three are `null`.

#### PATCH `/api/workouts/toggle-exercise`
- Access: client. Body: `workoutId objectId`, `exerciseId objectId`. Flips `isCompleted` on the exercise and recomputes the day's `isCompleted`.
- 200 `{ success, data: <Workout> }`. 404 `Workout not found` / `Exercise not found`.

#### PATCH `/api/workouts/toggle-meal`
- Access: client. Body: `dietId objectId`, `mealId objectId`.
- 200 `{ success, data: <Diet> }`. 404.

#### GET `/api/workouts/my-plan`
- Access: client. 200 `{ success, plan: Plan|null, workouts: [Workout], diets: [Diet] }`.

**Note (possible bug):** the `Diet` model has **no day-level `isCompleted` field**. `toggle-meal` and the plan sync set `diet.isCompleted`, and Mongoose drops it (strict schema), so Diet docs never carry it. With `strictQuery: true`, the fallback in `GET /today` (`Diet.findOne({ isCompleted:false })`, used when every workout day is done) has that filter removed and returns the lowest-dayNumber diet day. Only the meal-level `isCompleted` works.

---

### 2.11 Chat: `/api/chat`

All routes need a session (any role, but only client and coach pairs can message).

Message doc: `{ _id, conversationId, senderId, text, type: 'text'|'call_declined'|'call_missed', isRead, status: 'sent'|'delivered'|'read', createdAt, updatedAt }`.

#### POST `/api/chat/send`
- Limiter: chat. Body: `receiverId objectId`, `text string(1–2000)`.
- Allowed only between a client and their **assigned, approved** coach, in either direction. A client also needs `coach_chat` (wellness or personal_training).
- After saving, the server emits **`receive_message`** to the receiver and **`message_sent`** to the sender's other tabs (section 3.3).
- 201 `{ success, data: <Message> }`.
- Errors: 403 `Messaging is only available between clients and their coach.` / `You can only message your own coach or clients.`. 402 `Coach chat needs an active coaching plan.` (`code: 'PLAN_REQUIRED'`).

#### GET `/api/chat/conversations`
- 200 `{ success, data: [{ _id, participants: [{ _id, name, role, avatar, profilePhoto? (coaches) }], lastMessage: <Message>|null, unreadCount, createdAt, updatedAt }] }` (max 100, most recently updated first).

#### GET `/api/chat/history/:otherUserId`
- Query: `page int 1–1000 = 1`, `limit int 1–100 = 30`.
- Allowed when a conversation already exists with that user, or the two are a client and coach pair. Otherwise 403.
- 200 `{ success, data: [Message] (oldest to newest within the page; page 1 = latest), contact: { _id, name, role, avatar, profilePhoto? } | null, hasMore }`. With no conversation yet: `data: []`, `hasMore: false`.

#### PUT `/api/chat/mark-read/:senderId`
- Marks every unread message from `senderId` to the caller as read (`isRead:true, status:'read'`). If any changed, it emits **`messages_read_by_receiver`** `{ conversationId, readerId }` to `senderId`.
- 200 `{ success, message:'Messages marked as read' }` (also when there is no conversation).

---

### 2.12 Nutrition log: `/api/nutrition`

All routes: signed-in, roles `user`, `trainer`, `wellness_coach`. Meal slots by index: `0 Breakfast, 1 Lunch, 2 Dinner, 3 Snacks`.

Log shape: `{ _id?, user, date, meals: [{ _id, name, items: [{ _id, name, calories, protein, carbs, fat }] }] (4), waterIntake (ml), waterGoal (ml), targetCalories, targetProtein, targetCarbs, targetFat, persisted?: false (only on a not-yet-saved empty log) }`.

Writes (add item, water, water goal) are allowed only for dates from **730 days ago up to tomorrow**, in the user's time zone. Otherwise: 400 `That date cannot be changed`.

#### GET `/api/nutrition/:date`
- Params: `date isoDate`. 200 `{ success, log }`. Reading never creates a log; a missing day returns an empty log with `persisted:false` and no target fields.

#### POST `/api/nutrition/:date/meal/:mealIndex`
- Write-limited. Params: `date`, `mealIndex int 0–3`. Body: `name string(1–100)`, `calories 0–5000`, `protein 0–500`, `carbs 0–1000`, `fat 0–500` (all required).
- 200 `{ success, log }` (each slot keeps its last 100 items).

#### DELETE `/api/nutrition/:date/meal/:mealIndex/:itemId`
- Write-limited. Params as above plus `itemId objectId`. 200 `{ success, log }`. This route does not check the date range.

#### PUT `/api/nutrition/:date/water`
- Write-limited. Body: `amount int 0–10000` (ml, total for the day, not an increment). 200 `{ success, log }`.

#### PUT `/api/nutrition/:date/water-goal`
- Write-limited. Body: `goal int 500–10000` (ml). 200 `{ success, log }`.

---

### 2.13 Progress and workout logger: `/api/progress`

All routes need a session. "self" = roles `user`, `trainer`, `wellness_coach`.

#### POST `/api/progress/workouts`
- Access: self. Write-limited.
- Body:
  - `title? string(1–80)`
  - `date? isoDate` (default: today in the user's time zone)
  - `startTime? date`, `endTime? date` (duration = end − start, from 0 to 600 min; end defaults to now)
  - `notes? string(≤2000)`
  - `exercises` (1–40): `{ exerciseId? string(≤80), id? string(≤80), name string(1–100), muscle? string(≤40), equipment? string(≤40), sets: [{ setNumber? 1–50, weight 0–1000 = 0, reps 0–1000 = 0, rpe? 1–10|null, isCompleted boolean = false (a real boolean, not coerced), previous? string(≤40) }] (max 50) = [] }`
- Volume, sets, best 1RM and PR badges are computed on the server (from completed sets only). It also syncs that day's `strengthLogs` in ProgressLog.
- 201 `{ success, message:'Workout logged successfully!', workout: <WorkoutLog>, prBadges: string[] }`.
- WorkoutLog: `{ _id, user, title, date, startTime, endTime, durationMinutes, totalVolume, totalSets, exercises: [{ exerciseId, name, muscle, equipment, sets: [{ setNumber, weight, reps, rpe, isCompleted, previous }], best1RM, totalExerciseVolume }], notes, prBadges, createdAt, updatedAt }`.

#### GET `/api/progress/workouts`
- Access: self. 200 `{ success, workouts: [WorkoutLog] }` (100 latest).

#### DELETE `/api/progress/workouts/:id`
- Access: self. 200 `{ success, message:'Workout log deleted successfully' }`. 404 `Workout log not found or unauthorized`.

#### GET `/api/progress/exercises`
- Access: self. 200 `{ success, exercises: [...predefined (≈451), ...custom] }`.
  - Predefined item: `{ id, name, muscle, primaryMuscle, secondaryMuscles, equipment, isPopular?, instructions: string[], videoUrl?, thumbnailUrl? }`.
  - Custom item: `{ id, name, muscle, primaryMuscle, secondaryMuscles:'Custom movement', equipment, instructions, isCustom:true }`.

#### POST `/api/progress/exercises/custom`
- Access: self. Write-limited. Body:
  - `name string(2–60)`
  - `muscle 'Chest'|'Back'|'Legs'|'Shoulders'|'Arms'|'Core'|'Full Body'|'Cardio'|'Other'`
  - `equipment 'Barbell'|'Dumbbell'|'Machine'|'Cable'|'Bodyweight'|'Kettlebell'|'Other'`
- 201 `{ success, message:'Custom exercise created!', exercise: { id, name, muscle, equipment, isCustom:true } }`.
- 400 (not 409) when the name exists in the library or in the user's own list, or when the user already has 200 custom exercises.

#### GET `/api/progress/exercise-stats/:name`
- Access: self. Params: `name string(1–100)` (URL-encode it; matched case-insensitively).
- 200 `{ success, stats: { exerciseName, maxWeight, best1RM, bestVolume, timesPerformed, history: [{ workoutId, workoutTitle, date, sessionMaxWeight, sets, best1RM, totalExerciseVolume }] } }`.

#### POST `/api/progress`
- Access: self. Write-limited.
- Body:
  - `date isoDate` (required)
  - `weight? 20–400`, `bodyFat? 1–75`
  - `measurements? { chest?, waist?, hips?, thigh?, arm?, neck? }` (each 5–300)
  - `strengthLog? { exercise string(1–100), weight 0.5–1000, reps 1–100, sets 1–50 }`
- One entry per day; the fields sent are merged. A `strengthLog` replaces that exercise's entry for the day.
- 200 `{ success, message:'Progress saved', log: { _id, user, date, weight?, bodyFat?, measurements, strengthLogs: [{ _id, exercise, weight, reps, sets, estimated1RM, volume }] } }`.

#### GET `/api/progress`
- Access: self. 200 `{ success, history: [ProgressLog] (oldest to newest, last 365), userMetrics: bodyMetrics|null, userMeasurements|null, userWeightHistory: [{ _id, date, weight }], workouts: [WorkoutLog] (oldest to newest, last 365) }`.

#### GET `/api/progress/:clientId`
- Access: roles `trainer`, `wellness_coach` + approved coach. The client must be assigned to this coach (403 otherwise).
- 200 `{ success, client: { _id, name, profilePicture }, history: [ProgressLog], workouts: [{ _id, title, date, durationMinutes, totalVolume, totalSets, prBadges }] (100, newest first) }`.
- **Note (bug):** `profilePicture` is read from a field the User model does not have (the field is `avatar`), so it is always `null`.

---

### 2.14 Schedule (live sessions): `/api/schedule`

All routes need a session. **"coach" here = roles `trainer` only** (wellness coaches never have slots) + approved coach.

Slot (AvailabilitySlot): `{ _id, trainerId (coach's User id), date, startTime, endTime, timezone, capacity (1–3), bookedCount, status: 'open'|'full'|'cancelled', createdAt, updatedAt }`.
Booking (SlotBooking): `{ _id, slotId, clientId, trainerId (coach's User id), status: 'pending'|'accepted'|'rejected'|'cancelled', rebookUsed, rejectionReason, clientNote, createdAt, updatedAt }`.

#### POST `/api/schedule/slots`
- Access: coach. Write-limited.
- Body: `date isoDate`, `workStart int 0–23`, `workEnd int 1–24` (> workStart, at most 14 hours later), `capacity int 1–3`, `timezone? timeZone` (default: the user's time zone).
- Creates 1-hour slots in that time zone and skips hours already past. The date must be from today to 60 days ahead. A cancelled slot at the same start time is reopened instead of duplicated.
- 201 `{ success, message:'N slot(s) added[, M already existed]', data: [Slot] }`. 400 for a past date, more than 60 days ahead, or all hours past.

#### GET `/api/schedule/slots/my`
- Access: coach. Query: `date? isoDate`. Returns upcoming slots that are not cancelled (or only that day's).
- 200 `{ success, count, data: [Slot + pendingCount + acceptedCount] }`.

#### PATCH `/api/schedule/slots/:slotId/cancel`
- Access: coach. Body: `reason? string(≤300)`.
- Cancels the slot. Every pending or accepted booking on it becomes `rejected`, and each of those clients gets socket **`booking_rejected`**.
- 200 `{ success, message:'Slot cancelled', affectedBookings }`. 404 `Slot not found`.

#### GET `/api/schedule/bookings/slot/:slotId`
- Access: coach. 200 `{ success, count, data: [Booking + clientId { _id, name, avatar }], slot }`. 404.

#### GET `/api/schedule/bookings/incoming`
- Access: coach. Query: `status? 'pending'|'accepted'|'rejected'|'cancelled'`.
- 200 `{ success, count, data: [Booking + clientId { _id, name, avatar } + slotId { _id, startTime, endTime, status, timezone }] }` (max 200). Note: `count` is counted **before** bookings with a deleted slot are filtered out.

#### PATCH `/api/schedule/bookings/:bookingId/respond`
- Access: coach. Body (discriminated on `action`): `{ action:'accept' }` or `{ action:'reject', rejectionReason string(3–300) }`.
- Only answers `pending` bookings. A reject frees the seat (slot back to `open`).
- Emits **`booking_accepted`** or **`booking_rejected`** to the client.
- 200 `{ success, message:'Booking accepted'|'Booking rejected', data: <Booking> }`. 409 `This booking has already been answered`. 404.

#### GET `/api/schedule/slots/:slotId/verify-access`
- Access: signed-in (any role). Says whether the caller may join the video room now.
- 200 `{ success:true, canJoin:true, role:'trainer'|'client', startTime, endTime }`.
- 403 `{ success:false, canJoin:false, message, opensAt? }`. `opensAt` is set when it is too early (the room opens 10 min before `startTime`).
- Rules: the slot's own coach (role trainer, approved), or a client with an **accepted** booking and the `live_sessions` feature. Only from start − 10 min until `endTime`. Cancelled slots are refused.

#### GET `/api/schedule/my-trainer-id`
- Access: roles `user`. 200 `{ success, trainerUserId, trainerRole }`. 409 `You do not have a coach yet…` / `Your coach is not available right now.`.

#### GET `/api/schedule/slots`
- Access: roles `user` + **feature: live_sessions**. Query: `trainerId? objectId` (must equal the assigned coach's **User id**, else 403), `date? isoDate` (user's time zone).
- 200 `{ success, count, data: [Slot] }` (open, not ended, max 200). 409 when the client has no coach.

#### POST `/api/schedule/bookings`
- Access: roles `user` + **feature: live_sessions**. Limiter: booking. Body: `slotId objectId`, `clientNote? string(≤500)`.
- At most 3 pending or accepted bookings at a time. The slot must belong to the assigned coach, be `open` and not yet started. Emits **`booking_requested`** to the coach.
- 201 `{ success, message:'Booking requested. Your coach will confirm it.', data: <Booking status:'pending'> }`.
- Errors: 404 `Slot not found`. 409 `This slot is no longer available` / `You can have up to 3 upcoming bookings at a time` / `You already have a booking for this slot` / `This slot just filled up…`.

#### GET `/api/schedule/bookings/my`
- Access: roles `user` (no feature gate). 200 `{ success, count, data: [Booking + slotId { _id, startTime, endTime, date, capacity, status, timezone } + trainerId { _id, name, avatar }] }` (not cancelled, max 100).

#### PATCH `/api/schedule/bookings/:bookingId/cancel`
- Access: roles `user`. Works for pending or accepted bookings, before the session starts. Frees the seat and emits **`booking_cancelled`** to the coach.
- 200 `{ success, message:'Booking cancelled', data: <Booking> }`. Errors: 404. 400 `This session has already started`. 409 `This booking can no longer be cancelled`.

---

### 2.15 Payment: `/api/payment`

Prices are in INR. Platform minimums: wellness **999**, personal_training **2499**. Coach platform subscription: **399** per 30 days. Platform commission: **5%**. Trainers sell `wellness` and `personal_training`; wellness coaches sell `wellness` only.

#### POST `/api/payment/webhook`
- Server-to-server (Razorpay). No session, no CSRF header. Header `x-razorpay-signature` = HMAC over the raw body. Handles `order.paid`, `payment.captured` and `payment.failed`.
- Responses: `{ status:'ok' }`, `{ status:'ignored' }`, `400 { success:false }`, `503 { success:false }` (secret not configured). The frontend never calls it.

#### GET `/api/payment/quote`
- Access: signed-in. Query: `trainerId objectId` (Trainer id), `plan 'wellness'|'personal_training'`.
- 200 `{ success, quote: { plan, amount (INR), currency:'INR', periodDays:30, trainer: { _id, name, role, profilePhoto } } }`.
- Errors: 404 `This coach is not available`. 400 `This coach offers the Wellness plan only` / `This coach does not offer that plan`.

#### POST `/api/payment/create-order`
- Access: signed-in, **role `user` only** (403 `Only client accounts can buy a coaching plan`). Limiter: payment.
- Body: `trainerId objectId`, `plan 'wellness'|'personal_training'`.
- 200 `{ success, orderId, amount (in **paise**), currency, key (Razorpay key id) }`.

#### POST `/api/payment/verify`
- Access: client only. Limiter: payment.
- Body: `razorpay_order_id` (`order_` + 6–40 alphanumeric characters), `razorpay_payment_id` (`pay_` + 6–40), `razorpay_signature` (64 hex).
- On success: sets `subscriptionTier`, `subscriptionExpiresAt` (+30 days) and **`assignedTrainer`** on the client (**this replaces the removed `assign-trainer` endpoint**), and credits the coach. Safe to repeat (idempotent).
- 200 `{ success, message:'Payment successful', user: <sessionUser> }`.
- Errors: 400 `Payment could not be verified` (bad signature; nothing changes). 404 `Payment not found`.

#### GET `/api/payment/key`
- Access: signed-in. 200 `{ success, key }`.

#### GET `/api/payment/admin/subscriptions`
- Access: roles `admin`. Query: `page = 1`, `limit 1–100 = 20`.
- 200 `{ success, subscriptions: [{ id, client, email, trainer (name | 'Platform fee' | '—'), plan, amount, platformFee, start, end, status:'active'|'expired' }], total, page, pages, activeMembers }`.

#### POST `/api/payment/trainer-subscription/create-order`
- Access: roles `trainer`, `wellness_coach` + approved coach. Limiter: payment. No body.
- 200 `{ success, orderId, amount: 39900, currency:'INR', key }`.

#### POST `/api/payment/trainer-subscription/verify`
- Access: approved coach. Body: same three Razorpay fields.
- 200 `{ success, message:'Platform subscription active', expiresAt }`. 400 / 404 as above.
- Note: nothing in the backend **enforces** the coach platform subscription (no middleware checks `Trainer.subscriptionExpiresAt`). It is informational only.

#### GET `/api/payment/trainer-transactions`
- Access: approved coach. 200 `{ success, data: [{ _id, user: { _id, name, avatar }, planTier, amount, platformFee, trainerEarning, createdAt, settledAt, periodEnd }] }` (successful client payments, max 500).

---

### 2.16 Payouts: `/api/payouts`

Payout (public shape): `{ _id, trainer, amount, status: 'pending'|'processed'|'rejected', adminRemarks, processedAt, createdAt, bankDetails: { accountName, bankName, ifscCode, accountLast4 } }`. The full account number is never listed.

#### POST `/api/payouts/request`
- Access: roles `trainer`, `wellness_coach` + approved coach. Limiter: payout.
- Body:
  - `amount int`, 1000 (`MIN_PAYOUT_INR`) to 10,000,000
  - `bankDetails`: `{ accountName string(2–100), bankName string(2–100), accountNumber` 9–18 digits`, ifscCode` 11 characters `^[A-Z]{4}0[A-Z0-9]{6}$` (upper-cased by the server)` }`
- The amount is taken from the balance at once (reserved).
- 201 `{ success, message:'Payout requested', payout, newBalance }`.
- Errors: 409 `You already have a payout request waiting for review`. 400 `Your available balance is lower than that amount`.

#### GET `/api/payouts/my-payouts`
- Access: roles `trainer`, `wellness_coach` (**no** approval check). 200 `{ success, payouts: [Payout] }` (`[]` when there is no Trainer profile).

#### GET `/api/payouts/all`
- Access: roles `admin`. Query: `status? 'pending'|'processed'|'rejected'`.
- 200 `{ success, payouts: [Payout with trainer populated { _id, userId: { _id, name, email, avatar }, name, role }] }` (max 500).

#### GET `/api/payouts/:id/bank-details`
- Access: roles `admin`, **requireReauth**. Writes an audit entry (`VIEW_BANK_DETAILS`).
- 200 `{ success, bankDetails: { accountName, bankName, ifscCode, accountLast4, accountNumber } }`. 404.

#### PATCH `/api/payouts/:id/process`
- Access: roles `admin`, **requireReauth**.
- Body (discriminated on `status`): `{ status:'processed', adminRemarks? string(≤500) = '' }` or `{ status:'rejected', adminRemarks string(3–500) }`.
- `processed` adds to the coach's withdrawn total. `rejected` returns the amount to the balance. Creates a Notification for the coach (no socket event).
- 200 `{ success, message, payout }`. 409 `This payout has already been decided`. 404.

---

### 2.17 AI assistant: `/api/ai`

All routes: signed-in, **roles `user`**, **feature: ai_assistant**.

AIChat doc: `{ _id, userId, title (≤60), messages: [{ _id, role:'user'|'ai', text, timestamp }] (keeps the last 200), createdAt, updatedAt }`.

#### GET `/api/ai/chat/history`
- 200 `{ success, data: [{ _id, title, createdAt, updatedAt }] }` (100, most recently updated first).

#### GET `/api/ai/chat/history/:chatId`
- 200 `{ success, data: <AIChat> }`. 404 `Chat not found`.

#### DELETE `/api/ai/chat/history/:chatId`
- 200 `{ success, message:'Chat deleted' }`. 404.

#### POST `/api/ai/chat`
- Limiter: ai. Quota: `ai_chat` 60/day. Body: `message string(1–1000)`, `chatId? objectId` (continue a chat; 404 if it is unknown).
- 200 `{ success, answer, chatId, remainingToday }`. A new chat gets its title from the first 40 characters of the message. 503 when the assistant fails (quota unit given back).

---

## 3. Socket.IO

### 3.1 Connecting

- Same host and port as the API (the server attaches Socket.IO to the HTTP server). Default path `/socket.io`.
- **Auth is the `jwt` session cookie only.** Connect with `withCredentials: true`. No token or user id is sent in `auth` or the query.
- The handshake `Origin` (if present) must be on the allowlist. CORS: methods GET and POST, credentials allowed.
- The account must be valid, active, and (users) verified at connect time. Otherwise the connection fails with `connect_error`: `err.message === 'unauthorized'` or `'origin_not_allowed'`.
- Max payload 64 KB. `pingTimeout` 20 s.
- On connect the socket **automatically joins its own room** (the account `_id` as a string). Every server-to-user event below is sent to that room, so all of the user's tabs get it.
- Rate limits per socket: 60 events burst, refilling at 20 per second. `room_ice` has its own bucket (300 burst, 60 per second). Over the limit, or when a payload fails validation, the server emits `error_message` and the event is dropped.

### 3.2 Client to server events

Every payload is checked with zod. An invalid payload produces `error_message { event, message:'Invalid request' }`. `id` = 24 hex characters.

| Event | Payload | Ack | Behaviour |
|---|---|---|---|
| `setup_user` | (anything) | none | **No-op**, kept for older clients. The personal room is joined automatically. |
| `mark_messages_read` | `{ otherUserId: id }` | none | If a conversation with `otherUserId` exists, emits `messages_read_by_receiver { conversationId, readerId }` to `otherUserId`. **It does not change the database.** To persist read state, call `PUT /api/chat/mark-read/:senderId` (which also emits the same event). |
| `join_video_room` | `{ roomId: id }` (the slot id) | `ack({ ok:true, role:'trainer'\|'client', endsAt })` or `ack({ ok:false, message })` | Checked against the database with the same rules as `verify-access`. On denial the server also emits `video_room_denied { roomId, message }`. On success the server emits `existing_peers` to the caller and `peer_joined` to the others. If the same account was already in the room from another socket, that socket gets `video_room_replaced { roomId }` and is removed. |
| `request_peers` | `{ roomId: id }` | none | If the caller is in the room, the server emits `existing_peers` again. |
| `room_offer` | `{ roomId: id, targetUserId: id, offer: { type:'offer'\|'answer', sdp: string ≤20000 } }` | none | Relayed only if both sender and target are in the room. The target gets `room_offer { offer, fromUserId }`. |
| `room_answer` | `{ roomId, targetUserId, answer: { type, sdp } }` | none | The target gets `room_answer { answer, fromUserId }`. |
| `room_ice` | `{ roomId, targetUserId, candidate: { candidate: string ≤2000, sdpMid?: string ≤64 \| null, sdpMLineIndex?: int 0–64 \| null, usernameFragment?: string ≤256 \| null } }` | none | The target gets `room_ice { candidate, fromUserId }`. |
| `leave_video_room` | `{ roomId: id }` | none | Leaves the room. The others get `peer_left { userId }`. Disconnecting does the same for every room. |

`fromUserId` is always set by the server from the session. A client cannot supply it.

### 3.3 Server to client events

| Event | Payload | Sent to / when |
|---|---|---|
| `receive_message` | `{ _id, conversationId, senderId, text, type:'text', isRead:false, status:'sent', createdAt, updatedAt, __v, senderName, receiverId }` | The receiver's room, after `POST /api/chat/send` succeeds. |
| `message_sent` | the same payload as `receive_message` | The **sender's** room (keeps other tabs in sync), after `POST /api/chat/send`. The sending tab also gets it, so de-duplicate by `_id`. |
| `messages_read_by_receiver` | `{ conversationId, readerId }` | The original sender, after `PUT /api/chat/mark-read/:senderId` changed at least one message, or after the socket event `mark_messages_read` from the reader. |
| `receive_notification` | the Notification doc `{ _id, user, title, message, type:'system', isRead:false, link:'', createdAt, updatedAt }` | The target user, after `POST /api/managers/notify`. **This is the only notification that is pushed live.** Notifications created by trainer approval, rejection or reinstatement, payments and payouts are saved only; fetch them with `GET /api/notifications`. |
| `booking_requested` | `{ bookingId, slotId, clientName }` | The coach (their User id room), after `POST /api/schedule/bookings`. |
| `booking_accepted` | `{ bookingId, slotId, message:'Your session booking was accepted.' }` | The client, after a coach accepts. |
| `booking_rejected` | `{ bookingId, slotId, reason, message }` | The client, after a coach rejects (`message:'Your booking request was declined.'`) **or cancels the slot** (`message:'Your coach cancelled a session you booked.'`, `reason` = the slot-cancel reason or `'Your coach cancelled this session.'`). |
| `booking_cancelled` | `{ bookingId, slotId }` | The coach, after the client cancels a booking. |
| `existing_peers` | `[{ userId, socketId, userName, role:'trainer'\|'client' }]` | The caller, after `join_video_room` or `request_peers`. |
| `peer_joined` | `{ userId, socketId, userName, role }` | Others in the video room. |
| `peer_left` | `{ userId }` | Others in the video room (leave or disconnect). |
| `room_offer` / `room_answer` / `room_ice` | `{ offer \| answer \| candidate, fromUserId }` | The target peer (relayed). |
| `video_room_denied` | `{ roomId, message }` | The caller, when `join_video_room` is refused. |
| `video_room_replaced` | `{ roomId }` | The account's older socket, when the same account joins the room from a new socket. |
| `error_message` | `{ event, message }` | The caller: rate limit (`'Too many requests. Please slow down.'`), invalid payload (`'Invalid request'`) or a handler error (`'Something went wrong'`). |

### 3.4 Forced logout

There is **no `force_logout` event**. The server calls `disconnectSockets(true)` on the account room. The client sees a `disconnect` event with reason `"io server disconnect"`, and reconnecting fails with `connect_error 'unauthorized'` (because the session is now invalid). Treat that pair as "signed out": clear local state and go to login. This happens on:
- admin or manager user suspend (`PUT /api/admin/users/:id/suspend`)
- user delete (`DELETE /api/admin/users/:id`)
- coach suspend (`PUT /api/admin/trainers/:id/suspend`). **Exception:** this suspends only the Trainer profile, not the User account or its session. The socket handshake does not check the Trainer status, so the coach's socket **can reconnect at once**, and the session keeps working on routes that are not coach-only. Only coach routes return `TRAINER_SUSPENDED`. The frontend should not treat this disconnect alone as a logout.
- manager suspend or delete (`PUT /api/managers/:id` with `status:'suspended'`, `DELETE /api/managers/:id`)

**Not** triggered by `change-password`, `reset-password` or `logout-all`, even though the socket module comment says password changes disconnect. Those revoke the HTTP session, but an already-open socket stays connected until it reconnects.

---

## 4. Removed and changed endpoints (compared with snapshot `191df43`)

Checked against `git show 191df43:backend/server.js`, `…/modules/*/…routes.js` and `…/modules/video/session.routes.js`.

### 4.1 Removed HTTP routes

| Old route | Status | Replacement |
|---|---|---|
| `GET /api/sessions/slots` (client) | Removed (the whole `/api/sessions` mount and `modules/video/session.routes.js` are gone) | `GET /api/schedule/slots` (needs `live_sessions`) |
| `POST /api/sessions/book` (client) | Removed | `POST /api/schedule/bookings` `{ slotId, clientNote? }` |
| `GET /api/sessions/my-sessions` (user, trainer) | Removed | Client: `GET /api/schedule/bookings/my`. Coach: `GET /api/schedule/slots/my` and `GET /api/schedule/bookings/incoming` |
| `POST /api/chat/call-log` | Removed | None. 1:1 calls no longer exist, and nothing creates `call_declined`/`call_missed` messages any more. |
| `PUT /api/users/assign-trainer` (it was **PUT**, not POST) | Removed | None as a direct call. The coach is assigned when a payment succeeds: `POST /api/payment/create-order`, then Razorpay checkout, then `POST /api/payment/verify` (the webhook does it too). |

Every other old route still exists at the same method and path.

### 4.2 Old routes whose allowed callers got narrower

These still exist, but callers that used to work now get 401, 402 or 403:
- `GET /api/admin/audit-logs`, `GET /api/admin/revenue`: **admin only** (managers were allowed before).
- `GET /api/progress/:clientId`: approved coach of that client only (admin was allowed before).
- `/api/workouts` coach routes: approved coach only. `admin` was removed from the role list.
- `/api/schedule` coach routes (`POST /slots`, `GET /slots/my`, slot cancel, `bookings/slot/:slotId`, respond): **role `trainer` only** + approved. `wellness_coach` was removed.
- `GET /api/schedule/slots`, `POST /api/schedule/bookings`: also need `live_sessions` (personal_training).
- `/api/food-ai/*`: role `user` only. `analyze-image`, `log` and `history` also need `food_ai`.
- `/api/transformation/*`: role `user` only.
- `/api/ai/*`: role `user` + `ai_assistant`.
- `/api/nutrition/*`: roles `user`, `trainer`, `wellness_coach` (it used to accept any signed-in account).
- `/api/progress/*` (own data): roles `user`, `trainer`, `wellness_coach`.
- `/api/users/profile`, `body-metrics`, `weight`, `avatar`: not managers.
- `POST /api/payment/create-order`, `POST /api/payment/verify`: clients only.
- Trainer workspace (`/api/trainers/clients`, `dashboard-stats`, `unread-messages`, `earnings`, `PUT /profile`), coach payment routes and `POST /api/payouts/request`: approved coach (pending, rejected or suspended coaches get `TRAINER_*` 403).
- `PUT /api/admin/trainers/:id/reject` and `/suspend`, `PUT /api/admin/users/:id/suspend`, `DELETE /api/admin/users/:id`, `POST|PUT|DELETE /api/managers[/:id]`, `PATCH /api/payouts/:id/process`: now **requireReauth**. Reject and suspend also need `reason` (3–500), and DELETE user needs a body `{ reason }`.
- Every unsafe method now needs `X-Requested-With: fetch`.

New routes that did not exist in the snapshot: `POST /api/auth/register-coach`, `resend-otp`, `logout-all`, `change-password`, `reauth`; `PUT /api/users/notification-prefs`; `PUT /api/admin/trainers/:id/reinstate`; `PUT /api/admin/users/:id/activate`; `GET /api/food-ai/quota`; `PUT /api/workouts/plan/:planId`; `GET /api/workouts/plan/by-id/:planId`; `DELETE /api/nutrition/:date/meal/:mealIndex/:itemId`; `GET /api/schedule/bookings/incoming`; `GET /api/payment/quote`; `GET /api/payouts/:id/bank-details`.

### 4.3 Removed socket events

| Old event (direction) | Status | Replacement |
|---|---|---|
| `join_chat` (client to server) | Removed | None needed. The user room is joined automatically on connect. |
| `send_message` (client to server) | Removed | `POST /api/chat/send`. The server then emits `receive_message` and `message_sent`. |
| `message_delivered` (server to client) | No longer emitted | None. |
| `initiate_call`, `accept_call`, `reject_call`, `end_call` (client to server) | Removed | None (1:1 calling was removed). Live sessions use the video room events. |
| `incoming_call`, `call_accepted`, `call_rejected`, `call_ended` (server to client) | No longer emitted | None. |
| `webrtc_offer`, `webrtc_answer`, `webrtc_ice_candidate` (both directions) | Removed | `room_offer`, `room_answer`, `room_ice` inside an authorised video room. |

### 4.4 Socket events whose payload changed

| Event | Old payload | New payload |
|---|---|---|
| `mark_messages_read` (to server) | `{ senderId, chatId }` | `{ otherUserId }` (database not updated; use the HTTP mark-read) |
| `messages_read_by_receiver` (to client) | `{ chatId }` | `{ conversationId, readerId }` |
| `receive_message` (to client) | whatever the sending client sent (it included `chatId`) | the saved Message + `senderName` + `receiverId` (see 3.3). There is no `chatId`; use `conversationId`. |
| `join_video_room` (to server) | `{ roomId, userId, userName }` | `{ roomId }` + ack. Identity comes from the session; access is checked against the booking and slot. |
| `request_peers`, `leave_video_room` (to server) | `{ roomId, userId }` | `{ roomId }` |
| `room_offer` / `room_answer` / `room_ice` (to server) | included `fromUserId` | `fromUserId` is no longer accepted; the server adds it. Payloads are validated (see 3.2). |
| `existing_peers`, `peer_joined` (to client) | `{ userId, socketId, userName }` | adds `role` |
| `peer_left` (to client) | sent to the room named `roomId` | sent to the internal room `video:<roomId>` (no client change needed) |
| `error_message` (to client) | `{ message }` | `{ event, message }` |
| `setup_user` (to server) | joined the user room | no-op |

---

## 5. Ambiguities and suspected bugs found while documenting

Items 1–7, 9 and 11 were fixed after this reference was first written (2026-12-17); the sections above may still describe the old behaviour in places, and the fix wins:

1. Fixed: the Diet model now has a day-level `isCompleted`.
2. Fixed: `GET /api/progress/:clientId` returns `client.avatar` (not `profilePicture`).
3. Fixed: socket `mark_messages_read` now saves the read state, then emits `messages_read_by_receiver` (only if something changed).
4. Fixed: password change, password reset and logout-all disconnect live sockets. Suspending a coach also bumps the account's token version, so every session and socket of that coach ends and cannot reconnect.
5. Fixed: every saved notification is also pushed as `receive_notification` (coach approval/rejection/reinstatement, payments, payouts, manager notices, and new: booking requested/accepted/declined/cancelled, slot cancelled).
6. Fixed: the coach-chat 402 carries `code: 'PLAN_REQUIRED'`.
7. Fixed: `count` equals `data.length`.
8. **Coach platform subscription expiry is not enforced** anywhere. `subscription.isActive` is informational only (decision: see UPGRADE_PROGRESS.md).
9. Fixed: the nutrition item delete applies the writable-date check.
10. **Response key naming is not consistent**, so read each route carefully: `data` (most), `clients`, `plans`, `workouts`, `payouts`, `subscriptions`, `notifications`, `log`, `stats`, `earningsData`, `trainer`, `user`; and the flat keys on `GET /api/admin/dashboard`.
11. Fixed: custom-exercise duplicates return 409.
12. **`requireReauth` runs before validation** on admin, manager and payout routes. A bad body still gets `REAUTH_REQUIRED` first.
13. **Forgot/reset password covers `User` accounts only.** For managers, an admin sets a new password with `PUT /api/managers/:id { password }`.
14. **`text()` optional fields accept `''`.** For example `bio: ''` clears the bio, and `wellnessPrice: ''` in multipart coerces to `0` (shown as the platform minimum).

No route was found where a controller reads a body field that its validator strips. The bodies the controllers destructure all match their zod schemas. The one schema-versus-model mismatch is item 1.
