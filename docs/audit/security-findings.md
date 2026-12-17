# FitForge security findings

Read-only review, 2026-12-17, branch `upgrade/security-ux-hardening`.

**Method.** Every file under `backend/server.js`, `backend/middleware`, `backend/validators`, `backend/utils`, `backend/shared`, `backend/config`, `backend/scripts` and every `backend/modules/*/*.js` was read (`exerciseData.js` was sampled: it is a static catalogue). Selected frontend files were read for findings 19, 27 and 29. Nothing was executed, so every status below comes from reading the code path, not from a live exploit. `backend/.env` and `frontend/.env` were not opened. No secret values are printed here.

**Status key.** CONFIRMED = the code path was read end to end and behaves as described. PARTLY = some sub-claims hold, others do not (each is marked). NOT REPRODUCIBLE = the code does not behave as claimed.

**Two facts that shape many findings.**

- Express 5 uses the "simple" query parser by default, so `?a[$ne]=x` does not become an object. Operator injection is therefore only possible through JSON **bodies**, not query strings or path params.
- Mongoose `sanitizeFilter` is not enabled anywhere (no match in the backend), so any object that reaches a filter from `req.body` is treated as a query operator.

---

## Numbered findings

### 1. resetPassword operator injection; missing validation; clear-text tokens — CONFIRMED (one sub-claim not reproducible)

**Evidence**

- `backend/modules/auth/auth.controller.js:72-85`: `const { token, password } = req.body` then `User.findOne({ resetPasswordToken: token, resetPasswordExpiry: { $gt: new Date() } })`.
- `backend/modules/auth/auth.routes.js:33`: `router.post('/reset-password', passwordLimiter, resetPassword)` has no `validateRequest`.
- `backend/modules/auth/auth.routes.js:26,28`: the only two `validateRequest(...)` uses in the whole backend.
- `backend/validators/validateRequest.js:17,37`: validates `req.body` only and writes to `req.validatedBody`; controllers keep reading the raw `req.body`.
- `backend/modules/auth/auth.controller.js:46-47,116`: OTP and reset token are saved as generated. `backend/modules/users/user.model.js:68,72` are plain `String` fields.

**Code path.** The only checks before the query are `!token || !password` and `password.length < 8`. A body of `{"token": {"$ne": null}, "password": "xxxxxxxx"}` passes both, and Mongoose accepts `{ $ne: null }` for a String path. The query then matches any user holding an unexpired reset token, and that user's password is overwritten. An attacker first calls `/forgot-password` for the victim's email (this creates the token), then sends the injected reset. This works against admins too, because admins live in the `User` collection. The limiter (5 per hour per IP, shared by both routes) does not stop it. If several users have live tokens, the first match is hit, so the attack can also reset a bystander.

**Sub-claim not reproducible: "reusable".** The reset token is cleared on use (`auth.controller.js:92-93`) and the OTP is cleared on success (`167-168`). Both are single-use. They are stored unhashed, which is the real issue.

**Fix design**

- `backend/validators/auth.schemas.js`: add `resetPasswordSchema` (`token: z.string().regex(/^[a-f0-9]{64}$/)`, `password` with the register rules), `forgotPasswordSchema`, `verifyOtpSchema` (`userId` 24-hex, `otp` `/^\d{6}$/`), `googleSchema`.
- `backend/validators/validateRequest.js`: accept `{ body, params, query }` schemas, use `.strict()` objects, and **replace** `req.body` with the parsed data (do not assign `req.query` in Express 5: it is a getter; put parsed query on `req.validatedQuery`).
- `backend/config/db.js`: `mongoose.set('sanitizeFilter', true)` before connect, as defence in depth.
- `auth.controller.js`: store `sha256(token)` and `sha256(otp)`; look up by the hash; compare OTPs with `crypto.timingSafeEqual`.
- Add a zod schema to every mutating route (see findings 6, 9, 11, 14, 22 and N4 for the ones that are exploitable today).

### 2. googleLogin verifies an unverified password account and skips trainer checks — CONFIRMED

**Evidence.** `backend/modules/auth/auth.controller.js:357`, `372-376` (`if (!user.isVerified) { user.isVerified = true; await user.save() }`), `383-395` (token and cookie issued), `421` (`trainerStatus: null`). Compare with the password login checks at `208-219`.

**Code path.** An attacker registers the victim's email with a password of their choice; the account stays unverified. When the victim later signs in with Google, the existing row is found, marked verified, and the attacker's password hash is kept. The attacker can now log in with that password. Separately, `googleLogin` never loads the `Trainer` document and never looks at `user.status`, so a pending or suspended trainer who has a Google account for the same email receives a 7-day cookie that password login would refuse. (`protect` still blocks `User.status === 'suspended'` on later requests, but nothing blocks `Trainer.status`; see finding 3.)

**Fix design.** In `googleLogin`, when the existing user is unverified: replace `password` with a fresh random hash, clear `otp`, `otpExpiry`, `resetPasswordToken`, `resetPasswordExpiry`, then set `isVerified`. Move the status checks into one shared helper (`assertCanLogin(user)` in `auth.service.js`: user suspended, trainer pending, trainer suspended) and call it from both `login` and `googleLogin`.

### 3. Trainer approval is enforced only in the React guard — CONFIRMED (two endpoints are exceptions)

**Evidence**

- UI guard: `frontend/src/shared/components/ProtectedRoute.jsx:31-99`.
- `backend/middleware/authenticate.js:35`: only `user.status` (the `User` document) is checked. `suspendTrainer` writes `Trainer.status` only (`backend/modules/admin/admin.controller.js:65`).
- Endpoints that do check `status === 'approved'`: `createSlots` (`backend/modules/schedule/schedule.controller.js:18-24`) and `createTrainerSubscriptionOrder` (`backend/modules/payment/payment.controller.js:250`).
- Endpoints with role check only: everything in `backend/modules/trainers/trainer.routes.js:32-44,77`; `backend/modules/workout/workout.routes.js:13,17,34,37`; `backend/modules/progress/progress.routes.js:33`; `backend/modules/schedule/schedule.routes.js:30-39`; `backend/modules/payouts/payout.routes.js:13-14`; `backend/modules/payment/payment.routes.js:28-29`; chat (`chat.routes.js`, no role check at all).

**Code path.** Password login refuses pending and suspended trainers (`auth.controller.js:212-218`), but a cookie issued before suspension stays valid for 7 days, Google login skips the check (finding 2), and rejected trainers are allowed to log in by design. With a valid cookie, such a trainer can list clients and their body metrics, create plans, respond to bookings, message clients and request payouts (`requestPayout` never reads `Trainer.status`). `Trainer.subscriptionExpiresAt` is also never enforced by any API.

**Fix design.** `backend/middleware/authorize.js`: add `requireApprovedTrainer` that loads `Trainer.findOne({ userId: req.user._id })`, returns 403 unless `status === 'approved'` (and, if the business rule wants it, `subscriptionExpiresAt > now`), and sets `req.trainer`. Mount it on every trainer route except `POST /trainers/complete-registration`, `PUT /trainers/resubmit` and `GET /trainers/me/profile`. Controllers then use `req.trainer` instead of re-querying.

### 4. Socket.IO handlers trust client data — CONFIRMED

**Evidence** (`backend/server.js`)

- `167-182`: handshake verifies the JWT only. No DB lookup, so suspended or deleted accounts connect, and a connected socket is never re-checked.
- `185-190`: `join_chat` allows any string that merely **contains** the caller's id.
- `196-209`: `send_message` relays the whole client object to `data.chatId`, any room, with no membership check. A user's personal room is their user id (`223`), so anyone can push a forged `receive_message` (any `senderId`, `senderName`, `text`) to any user. The frontend turns that into a browser notification and a click-through path (`frontend/src/shared/context/SocketContext.jsx:85-98`).
- `211-213`: `mark_messages_read` to any room.
- `227-253`: `initiate_call`, `accept_call`, `reject_call`, `end_call`, `webrtc_offer`, `webrtc_answer`, `webrtc_ice_candidate` forward to any id, with client-supplied `callerData`.
- `256-278`: `join_video_room` joins any `roomId` with a client-supplied `userId` and `userName`, and returns the peer list. No booking check; `GET /api/schedule/slots/:slotId/verify-access` is only called by the UI.
- `293-312`: `room_offer`, `room_answer`, `room_ice` trust `fromUserId`.
- `314-322`: `leave_video_room` deletes any `userId` from any room (kick).
- `162-164`: `videoRooms` grows without limit.

See also N3: a malformed payload to these handlers shuts the server down.

**Fix design** (all in `backend/server.js`, ideally moved to `backend/modules/realtime/socket.js`)

- Handshake: after `jwt.verify`, load the user (User, then Manager), reject if missing or suspended, store `{ id, role, name }` from the DB.
- `join_chat`: compute the room server-side as `[me, other].sort().join('_')` and require an existing `Conversation` with both participants (or the same relationship rule as `sendMessage`).
- `send_message`: do not relay client objects. Emit from `chat.controller.js` `sendMessage` after the DB write (`req.io.to(room).emit(...)`), with `senderId` taken from `req.user`.
- Calls and `webrtc_*`: require the same client-trainer relationship; build `callerData` on the server.
- Video rooms: require an `AvailabilitySlot` owned by the caller or an accepted `SlotBooking`; key the room map by `socket.user.id`; cap room size at the slot capacity plus one.
- Validate every payload shape and wrap every handler in try/catch.

### 5. `backend/scripts/seed-demo-accounts.js` — CONFIRMED

**Evidence**

- `:21`: one hardcoded password constant shared by all demo accounts (value not reproduced here). `:167` prints it to the console.
- `:58-63`: an account with `role: 'admin'`.
- `:103-110`: connects to whatever `MONGODB_URI` is in `backend/.env`; no `NODE_ENV` or hostname guard, no confirmation.
- `:121-134`: upsert by email **overwrites the password** of any existing account with those addresses.
- The file is untracked in git today, so it has not been committed yet.

**Schema mismatches**

| Script line | Problem |
|---|---|
| `:29`, `:130` | `subscriptionTier: 'pro'` is not in the enum (`user.model.js:24`: `free`, `wellness`, `personal_training`). `findOneAndUpdate` does not run validators by default, so the invalid value is stored. Server and UI checks that test `=== 'free'` then treat it as paid. |
| `:31-39`, `:131` | `biometrics` does not exist on `User` (the field is `bodyMetrics`, with `goalWeight` and `goal`). Strict mode drops it silently. |
| `:149`, `:151`, `:153-159` | `hourlyRate`, `totalSessions`, `certificates` do not exist on `Trainer` (schema has `pricing.*` and `certifications: [String]`). Dropped silently, so the demo coach has price 0. |
| `:18`, `:186-211` | `WorkoutPlan` is `workout.model.js`, which requires `planId` and `clientId`. The script passes `user`, `intensity`, `durationWeeks`, `days`, `nutritionTargets`. `create` fails validation, so the script exits with "Seeding failed" **after** the accounts (admin included) already exist. Step 5 (nutrition) is never reached. |
| `:186` | `WorkoutPlan.deleteMany({ user })` filters on a field that is not in the schema. With the Mongoose default (`strictQuery: false`) it matches nothing. If `strictQuery` were ever turned on, the filter would be stripped to `{}` and every workout would be deleted. |
| `:58-63` | The admin has no `adminRole`. |

**Fix design.** Refuse to run when `NODE_ENV === 'production'` or when the URI is not on an explicit allow-list; require a `--confirm` flag. Read the password from an env var or generate one per run and print it once. Drop the admin, or create it only behind a separate flag. Use `runValidators: true`. Build the workout through `Plan` + `Workout` with the real fields. Keep the file out of git, or commit it only after these changes.

### 6. `POST /api/workouts/plan` has no ownership check — CONFIRMED

**Evidence.** `backend/modules/workout/workout.routes.js:13`; `backend/modules/workout/workout.controller.js:13-32`. Line 22: `Plan.updateMany({ clientId, isActive: true }, { $set: { isActive: false } })`.

**Code path.** Any account with role `trainer`, `wellness_coach` or `admin` (approved or not) can send any `clientId`. The handler first deactivates that client's active plan, then creates a new plan that the client sees as theirs. `getClientPlan` in the same file does the assignment check (`161-168`); `createPlan` does not. Worse, `clientId` is not type-checked: `{"clientId": {"$ne": null}}` makes the `updateMany` deactivate **every active plan on the platform** before `Plan.create` fails with a cast error (see N4). `workouts[].exercises`, `diets[].meals` and `nutritionTargets` are passed through unbounded.

**Fix design.** In `createPlan`: validate with zod (`clientId` 24-hex, `type` enum, array and string caps), then require `User.exists({ _id: clientId, role: 'user', assignedTrainer: req.trainer._id })` (using `requireApprovedTrainer` from finding 3). Decide whether `admin` should be on this route at all; if yes, log it. Wrap deactivate + create + inserts in one transaction.

### 7. `PUT /api/admin/users/:id/suspend` and `deleteUser` — CONFIRMED

**Evidence.** `backend/modules/admin/admin.routes.js:19-20`; `backend/modules/admin/admin.controller.js:276-295` and `297-311`.

**Code path (suspend).** Managers are allowed. The handler loads any `User` by id and flips `status`. There is no check on the target's role, so a manager can suspend an admin, and an admin can suspend themselves or the last admin. It is a toggle with no body, so a repeated or replayed request silently re-activates. Line 291 returns the whole document, including the password hash, `otp` and `resetPasswordToken` (see N5).

**Code path (delete).** Admin only, but no self-delete guard, no last-admin guard, no role guard. `findByIdAndDelete` removes only the `User` row. Left behind: the `Trainer` document (still listed publicly as approved, with clients still pointing at it through `assignedTrainer`), `Payment`, `Payout`, `Conversation`, `Message`, `Plan`, `Workout`, `Diet`, `ProgressLog`, `WorkoutLog`, `NutritionLog`, `MealLog`, `AIChat`, `AvailabilitySlot`, `SlotBooking`, `Session`, `Report`, `Notification`, plus Cloudinary files. The audit entry uses the wrong action (finding 26).

**Fix design.** Replace the toggle with an explicit `{ status: 'active' | 'suspended', reason }` body. In both handlers reject when the target is the caller, when the target is an admin and the caller is not a super admin, and when it would remove the last active admin. Managers may act on `role: 'user'` targets only (or lose the route). Return a whitelisted projection. Implement delete as a service in `backend/modules/users/user.service.js` (currently empty): transaction that soft-deletes or anonymises the user, suspends and unlinks the trainer profile (`User.updateMany({ assignedTrainer }, { $unset })`), and keeps payments and payouts for accounting.

### 8. Public trainer endpoints return whole documents — CONFIRMED

**Evidence.** `backend/modules/trainers/trainer.routes.js:29,46` (no `protect`); `backend/modules/trainers/trainer.controller.js:110-119` (the `$project` removes only `userObj` and `effectivePrice`) and `133-145` (`findById` with no status filter and no projection).

**Sensitive fields exposed to anonymous callers** (from `trainer.model.js`): `email` (twice: the copy on the trainer and `userId.email`), `certifications` (URLs of uploaded certificate documents), `earnings.balance`, `earnings.totalEarned`, `earnings.withdrawn`, `subscriptionExpiresAt`, `status`, `rejectionReason`, `reason` (suspension reason), `approvedBy`, `reviewedBy`, `suspendedBy` (admin and manager ids), `approvedAt`, `reviewedAt`, `suspendedAt`, `reviews[].client` (client user ids), `userId._id`. `GET /api/trainers/:id` also serves **pending, rejected and suspended** profiles, including their certificates. `addReview` returns the same full document (`:581`).

**Fix design.** One `PUBLIC_TRAINER_FIELDS` projection in `trainer.controller.js` (`_id`, `userId: { _id, name, avatar }`, `role`, `bio`, `specialties`, `languagesSpoken`, `profilePhoto`, `experience`, `pricing`, `rating`, `reviewCount`, reviews as `rating/comment/date` plus reviewer first name). Use it in both handlers, add `status: 'approved'` to `getTrainerById`, and add a result cap to the list.

### 9. Chat — CONFIRMED

**Evidence** (`backend/modules/chat/chat.controller.js`)

- `142-144`: `limit = parseInt(req.query.limit) || 20`, no upper bound; a negative `page` gives a negative `skip` and a 500.
- `150-162`: `contactInfo` (`name email role avatar`) is loaded for **any** `otherUserId` and returned even when no conversation exists.
- `177-213`: `logCall` has no relationship or subscription check and no validation of `receiverId`. It creates a `Conversation` with any user and writes a message into it. The victim then sees the caller in their inbox, and `getConversations` (`:99`) shows each side the other's email.
- `50-64`: for trainers the client check sits inside `if (trainerDoc)`. A trainer-role account with no `Trainer` document skips it and can message anyone. Roles other than `user`, `trainer`, `wellness_coach` are not checked at all.

**Fix design.** Extract `assertCanChat(reqUser, otherUserId)` into `chat.service.js`: client must be paid and `otherUserId` must be the assigned coach's `userId`; trainer must have an approved profile and the other user must be assigned to them; everyone else is denied. Call it from `sendMessage`, `getMessages`, `logCall` and `markChatAsRead`. In `getMessages` return `contact` only after that check, clamp `limit` to 1..50 and `page` to >= 1. Validate ids as 24-hex strings.

### 10. Reviews — PARTLY

**Evidence.** `backend/modules/trainers/trainer.routes.js:79`; `backend/modules/trainers/trainer.controller.js:548-585`; `backend/modules/trainers/trainer.model.js:44`.

- **Any client can review any trainer: CONFIRMED.** Only `restrictTo('user')`. No check that the trainer is or was the caller's coach, that a payment exists, or that the trainer is approved.
- **Rating not limited to 1-5: CONFIRMED.** `rating: Number(rating)` (`:569`); the schema has no `min` or `max`. One review with a huge or negative value rewrites the average, which drives the default public sort (`:106`).
- **Duplicates: PARTLY.** A sequential second review is refused (`559-565`). The check is read-then-write on the whole document, so two concurrent requests can both pass.
- Also: `comment` has no length cap, and the response returns the full trainer document.

**Fix design.** Validate `rating` as an integer 1..5 and `comment` up to 1000 characters; add `min`/`max` to the schema. Require the caller's `assignedTrainer` to equal `:id` or a successful `Payment` for that pair. Write atomically: `Trainer.updateOne({ _id: id, status: 'approved', 'reviews.client': { $ne: req.user._id } }, { $push: { reviews } })`, then recompute `rating` and `reviewCount` in a second aggregation-pipeline update. Return only the new review.

### 11. Scheduling — CONFIRMED

**Evidence** (`backend/modules/schedule/schedule.controller.js`)

- `241-303`: `requestBooking` never compares the slot's `trainerId` with the caller's assigned coach, never checks `subscriptionTier`, and does not check that the slot is in the future.
- `277-303` with the catch at `313-321`: `bookedCount` is incremented first, then `SlotBooking.create` runs. On a duplicate (unique index `slotBooking.model.js:67-70`) the catch returns 409 and **does not decrement**. A cancelled booking keeps its row, so a client who cancelled can never rebook, and each retry burns one seat. Three duplicate requests make any capacity-3 slot unbookable.
- `13-48`, `70-96`: `workStart` and `workEnd` are only compared to each other. Strings, negatives, fractions and very large ranges are accepted, so one request can generate an enormous `insertMany`. `capacity` may be fractional. `date` format is not validated.
- `52-55`, `72-74`, `85`, `218-220`: dates are built with `new Date(y, m, d, h)`, in the **server's** timezone. `getMySlots` (`138-141`) uses UTC for the same concept. Slots shift when the server zone differs from the trainer's.
- `250-271`: `isRebook` marks `rebookUsed` but a plain request after a rejection is not blocked, so the "one free rebook" rule is not enforced.
- `456-517`: `respondToBooking` is read-then-write; two concurrent rejects decrement twice.

**Fix design.** `requestBooking`: validate `slotId`; load the slot; require a paid tier and `slot.trainerId` equal to the assigned coach's `userId`; require `startTime > now`. Run the seat increment and the booking insert in one transaction, or insert the booking first and compensate with `$inc: -1` when it fails. Re-use a cancelled row instead of inserting. `createSlots`: integers `0 <= workStart < workEnd <= 24`, integer capacity 1..3, `date` as `YYYY-MM-DD`, and an explicit IANA timezone stored on the trainer (compute instants with it; store UTC). Make `respondToBooking` and `cancelBooking` conditional updates on `status: 'pending'`.

### 12. Paid features are locked only in the UI; subscriptions never expire — CONFIRMED (direct chat is the exception)

| Feature | UI gate | Server check |
|---|---|---|
| Food AI scan `POST /api/food-ai/analyze-image` | `frontend/src/features/client/pages/FoodAIPage.jsx:53` | None (`foodai.routes.js:24`: `protect` + IP limiter) |
| AI assistant `POST /api/ai/chat` | `AIAssistantPage.jsx:180` | None (`rag.routes.js:53`) |
| Slot bookings `POST /api/schedule/bookings` | `SchedulePage.jsx:62` | None (`schedule.routes.js:55`: role only) |
| Legacy sessions `POST /api/sessions/book` | `MyCoachPage.jsx:79` | None (`session.controller.js:61-108`) |
| Video rooms (socket) | Calls `verify-access` first | None (`server.js:256`) |
| Transformation AI | none found | None (`transformation.routes.js:18,21`) |
| Direct chat `POST /api/chat/send` | `ChatWindowPage.jsx:28` | **Enforced** (`chat.controller.js:31-37`) |

**Expiry.** `User` has no expiry field (`user.model.js:22-26`). `subscriptionTier` is set on payment (`payment.controller.js:158-164`, `461-464`) and nothing ever resets it. `getAllSubscriptions` only computes an "Expired" label for display (`payment.controller.js:517-528`). Trainer `subscriptionExpiresAt` is written (`admin.controller.js:19-21`, `payment.controller.js:336`) and only read for display (`trainer.controller.js:503-505`).

**Fix design.** Add `subscriptionExpiresAt` to `User`, set it in the shared payment fulfilment function (finding 14). Add `requireTier(...tiers)` to `backend/middleware/authorize.js` that checks tier **and** expiry from `req.user`; mount it on the routes above. Treat an expired tier as `free` in `protect` (compute an effective tier) so no cron job is needed for correctness.

### 13. Manager least privilege — CONFIRMED

- `GET /api/admin/revenue` allows managers (`admin.routes.js:24`). The handler returns platform totals and the **full list of successful payments** with payer and trainer names, Razorpay order and payment ids, and the stored signature (`admin.controller.js:315-322`, `379`).
- `updateManagerStatus` returns the manager document including the password hash (`manager.controller.js:56-64`). Admin-only route, still a hash leaving the server.
- Additional and more serious: `GET /api/admin/users` (managers allowed) returns OTPs and reset tokens. See **N2**.

**Full `restrictTo` table**

| Route | Roles allowed | Concern |
|---|---|---|
| GET `/api/admin/trainers` | admin, manager | Full trainer docs including earnings and certificates; unpaginated |
| PUT `/api/admin/trainers/:id/approve` | admin, manager | Approving a suspended trainer un-suspends them and restarts the 30-day trial (`admin.controller.js:12-21`) |
| PUT `/api/admin/trainers/:id/reject` | admin, manager | Can reject an already approved trainer; `reason` unbounded |
| PUT `/api/admin/trainers/:id/suspend` | admin, manager | Does not end the trainer's session (finding 3) |
| GET `/api/admin/dashboard` | admin | OK |
| GET `/api/admin/users` | admin, manager | Leaks `otp` and `resetPasswordToken`; `role=admin` overrides the admin exclusion; `limit` unbounded (N2) |
| PUT `/api/admin/users/:id/suspend` | admin, manager | No target checks; returns password hash (finding 7) |
| DELETE `/api/admin/users/:id` | admin | No guards, no cleanup (finding 7) |
| GET `/api/admin/audit-logs` | admin, manager | Managers read the whole trail, including admin actions |
| GET `/api/admin/revenue` | admin, manager | Financial data for managers (this finding) |
| GET `/api/managers/dashboard` | admin, manager | Returns emails of inactive users; acceptable if intended |
| POST `/api/managers/notify` | admin, manager | Arbitrary title and body to any user, no length cap, not logged (N13) |
| GET `/api/managers/trainers` | admin, manager | Full trainer docs including earnings |
| GET `/api/managers/trainers/:id/monitor` | admin, manager | Full trainer doc; also broken (N12) |
| GET, POST `/api/managers` | admin | `createManager` has no password rule (N19); not logged |
| PUT `/api/managers/:id` | admin | Returns password hash; not logged |
| DELETE `/api/managers/:id` | admin | Not logged |
| POST `/api/reports` | user | Any trainer, unlimited (N14) |
| GET `/api/reports`, PUT `/api/reports/:id/resolve` | admin, manager | Unpaginated; resolve not logged |
| GET `/api/payment/admin/subscriptions` | admin | Unpaginated |
| POST `/api/payment/trainer-subscription/create-order`, `/verify` | trainer, wellness_coach | Finding 14 |
| GET `/api/payment/trainer-transactions` | trainer, wellness_coach | No approval check; returns payer emails |
| POST `/api/payment/create-order`, `/verify`; GET `/key` | **any authenticated role** (no `restrictTo`) | Trainers, admins and managers can buy client plans (finding 15) |
| POST `/api/payouts/request`, GET `/my-payouts` | trainer, wellness_coach | No approval or suspension check |
| GET `/api/payouts/all`, PATCH `/api/payouts/:id/process` | admin | Finding 16 |
| GET `/api/trainers/me/profile`, `/clients`, `/dashboard-stats`, `/unread-messages`, `/earnings`; PUT `/profile` | trainer, wellness_coach | No approval check (finding 3) |
| POST `/api/trainers/complete-registration`, PUT `/resubmit` | trainer, wellness_coach | Unreachable for new sign-ups (finding 19) |
| POST `/api/trainers/:id/review` | user | Finding 10 |
| POST `/api/workouts/plan` | trainer, wellness_coach, admin | Finding 6 |
| GET `/api/workouts/plan/:clientId` | trainer, wellness_coach, admin | Handler needs a Trainer profile, so admin always gets 403 |
| GET `/api/workouts/my-assigned-plans`, `/my-assigned-diet-plans` | trainer, wellness_coach, admin | No approval check |
| POST `/api/workouts/custom-day`; GET `/today`, `/my-plan`; PATCH `/toggle-exercise`, `/toggle-meal` | client, user | Role `client` does not exist (dead value) |
| GET `/api/progress/:clientId` | trainer, wellness_coach, admin | Controller has a `manager` branch the route never lets through |
| POST `/api/schedule/slots`; GET `/slots/my`; PATCH `/slots/:slotId/cancel`; GET `/bookings/slot/:slotId`; PATCH `/bookings/:bookingId/respond` | trainer, wellness_coach | Only `createSlots` checks approval |
| GET `/api/schedule/my-trainer-id`, `/slots`, `/bookings/my`; POST `/bookings`; PATCH `/bookings/:bookingId/cancel` | user | Finding 11 |
| GET `/api/schedule/slots/:slotId/verify-access` | any authenticated | OK (ownership checked in handler) |
| GET `/api/sessions/slots`; POST `/api/sessions/book` | user | N9 |
| GET `/api/sessions/my-sessions` | user, trainer | `wellness_coach` excluded; trainer query uses the wrong id (N9) |
| `/api/users/*`, `/api/chat/*`, `/api/notifications/*`, `/api/nutrition/*`, `/api/food-ai/*`, `/api/transformation/*`, `/api/ai/*`, own `/api/progress/*` | any authenticated (no `restrictTo`) | Admins and managers can call client features; no tier checks (finding 12) |

**Fix design.** Remove `manager` from `/api/admin/revenue`, `/api/admin/audit-logs` (or filter to the manager's own actions) and `/api/admin/users/:id/suspend` for non-client targets. Give every admin and manager response an explicit projection. Add `restrictTo('user')` to client-only payment routes.

### 14. Payment verification races; verify not tied to the order creator — CONFIRMED

**Evidence** (`backend/modules/payment/payment.controller.js`)

- `verifyPayment` `128-145`: `findOne` by order id, then `if (payment.status === 'successful')`, then writes at `152-188`. The transaction does not help: both racers read `pending` before either commits.
- `handleRazorpayWebhook` `444-476`: same read-then-write, and no transaction at all. A failure after `payment.save()` leaves the payment `successful` with no credit and no retry.
- `verifyTrainerSubscription` `310-337`: same pattern; the 30-day extension is applied on each racer.
- No ownership: none of the three compares `payment.user` with `req.user._id`. `verifyTrainerSubscription` never checks `payment.planTier`, and extends **the caller's** subscription whatever order the signature belongs to. `verifyPayment` never checks that the tier is a client tier.

**Code path.** A client-side `/verify` and the `order.paid` / `payment.captured` webhook normally arrive within the same second. Both can pass the status check and both run `$inc` on `earnings.balance` and `earnings.totalEarned`, crediting the trainer twice for one payment. The same signature triple replayed in parallel to `/trainer-subscription/verify` extends the subscription more than once. See **N1** for a deterministic (no race needed) version of the double credit.

**Fix design.** One function `fulfilPayment({ orderId, paymentId, signature, expectedUserId })` in a new `payment.service.js`, used by all three callers. Inside a transaction: `Payment.findOneAndUpdate({ razorpayOrderId: orderId, status: 'pending', ...(expectedUserId && { user: expectedUserId }) }, { $set: { status: 'successful', razorpayPaymentId, razorpaySignature } })`. Only when that returns a document does it apply the side effects, chosen by `payment.planTier`. If it returns null, re-read and answer idempotently. Validate that all three Razorpay fields are strings before use.

### 15. createOrder: unapproved trainers, plan/coach mismatch, price — CONFIRMED

**Evidence.** `backend/modules/payment/payment.controller.js:18-36`, `39-69`; `backend/modules/payment/payment.routes.js:19`.

- **Unapproved trainers: CONFIRMED.** `Trainer.findById(trainerId)` with no status filter. Pending, rejected and suspended trainers can be paid and assigned. The `free` branch (`39-69`) does the same and bypasses the approved-only check in `assignTrainer` (`user.controller.js:24`).
- **Plan/coach mismatch: CONFIRMED.** `trainer.role` is never compared with `plan`. A `wellness` plan can be bought from a `trainer`, and `personal_training` from a `wellness_coach`.
- **Price: server-side, with a display mismatch.** The amount comes from the trainer document with floors of 999 and 2499 (`31-33`), which is correct. The checkout page reads `t.pricing?.personalMonthly` (`frontend/src/features/client/pages/CheckoutPage.jsx:100`), a field that does not exist (the schema field is `personalTrainingMonthly`), so it always displays 2499 while the server may charge more. Trainer prices have no upper bound or validation (`trainer.controller.js:296-301`).
- Also: no `restrictTo('user')`; no check for an existing active subscription; every call creates a Razorpay order and a pending `Payment` row with no rate limit; the `free` branch returns the caller's full user document including the password hash (N5).

**Fix design.** In `createOrder`: zod body (`plan` enum, `trainerId` 24-hex); `restrictTo('user')` on the route; `Trainer.findOne({ _id, status: 'approved' })`; require `plan === 'wellness'` only for `wellness_coach` and `personal_training` only for `trainer`; remove the `free` branch (keep `PUT /users/assign-trainer`). Store the amount in paise as an integer. Return the amount and let the UI display the server value. Bound prices in the trainer profile validators.

### 16. Payouts — CONFIRMED

**Evidence** (`backend/modules/payouts/payout.controller.js`, `payout.model.js`)

- **Race:** `139-161`. `findById`, check `status !== 'pending'`, then `$inc`, then `save`. Two concurrent `rejected` calls refund `earnings.balance` twice; two `processed` calls double `earnings.withdrawn`; one of each refunds money that was also marked paid.
- **Clear text:** `payout.model.js:13-18` stores `accountNumber` and `ifscCode` as plain strings.
- **Returned:** in full by `requestPayout` (`84-89`), `getTrainerPayouts` (`104-105`) and `getAllPayouts` (`116-121`, together with the full populated trainer document).
- **No audit log:** `processPayout` never calls `logAuditAction`, and the action enum (`audit.model.js:7-11`) has no payout value.
- Also: `requestPayout` does not check trainer approval or suspension; `adminRemarks` is unbounded; amounts are floats in rupees.

Note: `requestPayout` itself is atomic (`49-58`); that part is sound.

**Fix design.** `processPayout`: claim first with `Payout.findOneAndUpdate({ _id: id, status: 'pending' }, { $set: { status, adminRemarks, processedAt, processedBy: req.user._id } })`; apply the `$inc` only if a document came back, both inside one transaction. Encrypt `accountNumber` at rest (AES-256-GCM with a key from env, in a small `shared/utils/crypto.js`) and store `last4` separately; return only `last4` from the list endpoints, with the full number available to admins on a single-payout detail call that is itself logged. Add `PROCESS_PAYOUT` and `REJECT_PAYOUT` audit actions.

### 17. Auth hygiene — PARTLY

| Sub-claim | Status | Evidence |
|---|---|---|
| OTP and reset tokens in clear text | CONFIRMED | `auth.controller.js:46`, `116`; `user.model.js:68,72` |
| No resend-OTP | CONFIRMED | `auth.routes.js:26-33` has no such route. An expired OTP (`auth.controller.js:162-164`) cannot be replaced |
| Unverified account blocks re-registration | CONFIRMED | `auth.controller.js:31-34` returns "Email already exists" whatever `isVerified` is. Anyone can squat an email (and see finding 2) |
| Forgot-password user enumeration | CONFIRMED | `auth.controller.js:110-113` returns 404 "No account found with this email". Also `:33` on register, and `:197-199` on login ("Please verify your email first" is returned before the password is checked) |
| Inconsistent password rules | CONFIRMED | zod on register: 8 + uppercase + digit (`auth.schemas.js:38-42`). `resetPassword`: length 8 only (`auth.controller.js:78`). `createManager`: no rule at all (`manager.controller.js:23-33`). No maximum length anywhere |
| Password change does not end sessions | CONFIRMED | `auth.controller.js:91-94` only saves the hash. The JWT carries `{ userId, role }` (`:221-225`) and `protect` has no version or `passwordChangedAt` check |
| JWT algorithm not pinned | PARTLY | `authenticate.js:17`, `server.js:176`: `jwt.verify(token, secret)` with no `algorithms`. With a string secret, `jsonwebtoken` 9 accepts HS256/384/512 and rejects `none`, so this is hardening, not an exploitable hole |
| No per-account login throttle | CONFIRMED | `auth.routes.js:11-15`: IP only, 10 per 15 min in production and 100 otherwise; one limiter instance shared by register, verify-otp, login and google. See N6 for why production may get 100 |

**Fix design.** Hash OTP and token (finding 1). Add `POST /auth/resend-otp` (by email, generic response, per-account cooldown). In `register`, when the email exists and is unverified, replace name, password and OTP and resend. Make `forgot-password`, `register` and `login` return the same message and take similar time for known and unknown emails. One shared `passwordSchema` (minimum 10, maximum 128) used by register, reset, change and createManager. Add `tokenVersion` to `User` and `Manager`, put it in the JWT, compare it in `protect` and in the socket handshake, increment it on password reset, change, suspension and "log out everywhere". Pass `{ algorithms: ['HS256'] }` to both `jwt.verify` calls and `algorithm: 'HS256'` to `sign`. Add `failedLogins` and `lockUntil` on the account plus a limiter keyed on the normalised email.

### 18. No change-password endpoint — CONFIRMED

No route or controller contains a change-password handler (searched `backend/modules`, `server.js`, `middleware`). `auth.routes.js:26-33` and `user.routes.js:10-16` are the complete lists. A logged-in user can only change their password through the forgot-password email.

**Fix design.** `POST /api/auth/change-password` with `protect`, a limiter and a zod body `{ currentPassword, newPassword }`. Verify the current password with bcrypt, save the new hash, bump `tokenVersion`, issue a fresh cookie. Support both `User` and `Manager`.

### 19. Trainer sign-up cannot finish — CONFIRMED

**Evidence.** `backend/modules/auth/auth.controller.js:28-29` (`const role = 'user'`); `backend/validators/auth.schemas.js:45-47` (the schema accepts a role, including `admin`, which the controller then ignores); `backend/modules/trainers/trainer.routes.js:49-59` (`restrictTo('trainer', 'wellness_coach')`); frontend `frontend/src/features/auth/pages/TrainerRegisterPage.jsx` `handleRegister` (sends `role`), `handleVerifyOTP` (logs in), `handleFinalSubmit` (posts to `/trainers/complete-registration`).

**Code path.** The page registers, verifies the OTP, logs in and submits the application. The account was created with role `user`, so `restrictTo` answers 403 "Access denied: insufficient permissions". No API exists that turns a `user` into a `trainer`, so trainer accounts can currently be created only by the seed script or by editing the database. Because multer runs after `restrictTo`, the files are never even parsed.

**Fix design.** Keep public registration at role `user` (that part is correct) and remove `admin` from the schema enum. Change `POST /trainers/complete-registration` to `protect` + `restrictTo('user')` with a body field `applyAs: 'trainer' | 'wellness_coach'`. In the same transaction that creates the pending `Trainer` document, set `User.role` to the applied role. Every trainer API then relies on `requireApprovedTrainer` (finding 3), so a pending applicant has the role but no access. Reject the application when the user already has a paid client subscription or an assigned trainer.

### 20. Admin and manager session length; no re-authentication — CONFIRMED

**Evidence.** `auth.controller.js:221-233`: one login path for every role, JWT `expiresIn: '7d'`, cookie `maxAge` 7 days. No route asks for the password again: `deleteUser`, `suspendUser`, `processPayout`, `createManager`, `deleteManager`, `approveTrainer` all run on the cookie alone. No logout-everywhere, no idle timeout, no second factor.

**Fix design.** Choose the lifetime by role when signing (for example 8 hours for admin and manager, with a short idle timeout). Add `POST /auth/reauth` that checks the password and sets a short-lived (5 minute) signed `reauth` claim or cookie, and a `requireRecentAuth` middleware on destructive admin routes and payout processing. `tokenVersion` (finding 17) gives revocation.

### 21. Uploads — CONFIRMED

- **multer 1.x:** `backend/package.json:29` (`^1.4.5-lts.1`). Version audit is out of scope here (finding 28), but the line is confirmed.
- **`backend/middleware/upload.js:10-14`:** `/jpeg|jpg|png|pdf/` is unanchored and is tested against the client-supplied extension and the client-supplied MIME string. `.pdfx` passes, and so does any MIME that merely contains one of the words. File content is never inspected. `limits` sets only `fileSize`; there is no `files`, `fields` or `parts` cap. The same filter lets a PDF through as an avatar (`user.routes.js:15`) or a profile photo. Upload goes to Cloudinary with `resource_type: 'auto'` (`storage.service.js:41`).
- **`analyze-image`:** `foodai.controller.js:375` accepts any MIME in the data URI (`[A-Za-z-+\/]+`). `:383-387` uploads the decoded bytes to Cloudinary **before** any check and on **every** scan, then logs the URL. This is authenticated arbitrary file hosting on the owner's Cloudinary account, limited to 15 per 15 minutes per IP.
- **Meal log stores base64:** the page sends `imageUrl: imagePreview`, which is the data URI (`frontend/src/features/client/pages/FoodAIPage.jsx`, `handleLogMeal`). `logMeal` stores it unchanged (`foodai.controller.js:425-433`; `meallog.model.js:22` is an unbounded String). `getMealHistory` (`:495`) then returns every meal, with images, in one unpaginated response.
- **Global JSON limit:** `server.js:90-95` is `10mb` for every route, including unauthenticated ones, and `verify` keeps a second copy of every body in `req.rawBody`. The 15 MB guards in `transformation.controller.js:17,99` can never trigger.

**Fix design.** `upload.js`: allow-list exact MIME types, then sniff magic bytes on the buffer (`file-type` or a small local check) and derive the extension from the sniffed type; separate `imageUpload` (jpeg/png/webp) and `docUpload` (plus pdf); set `limits: { fileSize, files, fields, parts }`. `storage.service.js`: pass `resource_type: 'image'` (or `'raw'` for PDFs) and `allowed_formats`. `analyzeFoodImage`: allow `image/jpeg|png|webp`, cap decoded size (about 4 MB), sniff, do not upload on scan; return nothing to store until the user logs the meal. `logMeal`: accept only an `https://res.cloudinary.com/<cloud>/` URL that the server issued (or upload at log time). `server.js`: default `express.json({ limit: '100kb' })`; mount larger limits only on the three image routes; keep `rawBody` only for `/api/payment/webhook`.

### 22. createCustomExercise RegExp; missing size and range limits — CONFIRMED

**RegExp.** `backend/modules/progress/progress.controller.js:373`: `new RegExp(`^${trimmedName}$`, 'i')` from the raw body. `escapeRegex` is imported in the same file and used at `:409`, but not here. Effects: an invalid pattern throws (500), a catastrophic pattern runs on the database for the caller's own rows, and names with regex characters defeat the duplicate check. Scope is the caller's own data, so impact is low to medium.

**Missing limits**

| Input | Where | Gap |
|---|---|---|
| Workout log `exercises[]`, `sets[]`, `title`, `notes`, `durationMinutes`, `date`, weights, reps | `progress.controller.js:153-249`; `workoutLog.model.js` | No array caps, no string caps, no numeric ranges, `date` format unchecked |
| Custom exercise `name` | `progress.controller.js:361-383` | No length cap |
| Progress `measurements`, `strengthLog` | `progress.controller.js:59-66` | `measurements` spread from body; no ranges; `strengthLog.exercise` unbounded |
| Chat text | `chat.controller.js:20` | Capped at 2000 (OK), but `text` type is not checked |
| Trainer plan `title`, `description`, `workouts[]`, `exercises[]`, `diets[]`, `meals[]`, `nutritionTargets` | `workout.controller.js:13-54` | No caps or ranges |
| Client custom day | `workout.controller.js:190-219` | `exercises` unbounded |
| Report `details` | `report.controller.js:8-15`; `report.model.js:25-28` | Unbounded |
| Trainer `bio`, `specialties`, `languagesSpoken`, `experience` | `trainer.controller.js:159`, `189-205`, `283-301` | No caps; `experience` any number |
| Prices `wellnessPrice`, `personalPrice` | `trainer.controller.js:198-201`, `261-262`, `296-301` | Negative, fractional, huge and NaN accepted |
| Review `comment`, `rating` | `trainer.controller.js:567-572` | Finding 10 |
| Rejection and suspension `reason`, `adminRemarks`, notification `title` and `body` | `admin.controller.js:35`, `58`; `payout.controller.js:146`; `manager.controller.js:137` | Unbounded |
| Session `notes`; booking `rejectionReason` | `session.controller.js:104`; `schedule.controller.js:490` | Unbounded (`clientNote` is capped at 500 by the schema) |
| AI chat `message` | `rag.routes.js:55-87` | The model sees 500 characters, but the **full** message is stored; `messages` grows without limit |
| Profile `name`, `preferredLanguage`, `languagesSpoken`, body metrics | `user.controller.js:91-96`, `135-150` | No caps; metrics have no ranges (only `logWeight` does) |
| Nutrition item `name`, macros | `nutrition.controller.js:59-89` | No caps; no upper bounds |

**Fix design.** Line 373: `new RegExp(`^${escapeRegex(trimmedName)}$`, 'i')`, or better, store a `nameLower` field and use the existing unique index. For the rest: one zod schema per route under `backend/validators/` with explicit `.max()` on every string and array and `.min().max()` on every number, plus `maxlength` and `min`/`max` on the Mongoose schemas as a second layer.

### 23. AI — PARTLY

| Sub-claim | Status | Evidence |
|---|---|---|
| Client-supplied image prompt | CONFIRMED | `transformation.controller.js:92-106`. The prompt comes from the request, is cut to 500 characters and stripped to word characters, spaces, `.,-`. Any wording survives that, so the caller decides what Stability generates on the owner's key |
| Regeneration cost | CONFIRMED | No per-user quota or tier check on `/transformation/*`, `/food-ai/analyze-image` or `/ai/chat`. Only `generate-diet` has a per-user count (30 per month, `foodai.controller.js:8`, `94-108`), and that count is read-modify-write, so parallel requests can exceed it |
| Only per-IP limits | CONFIRMED | `foodai.routes.js:15-21`, `transformation.routes.js:9-15`, `rag.routes.js:10-16`: no `keyGenerator`, in-memory store. `aiChatLimiter` runs before `protect`. See N7 on `trust proxy` |
| Model JSON not validated | CONFIRMED | `JSON.parse` output is returned as is: `foodai.controller.js:149`, `412`; `transformation.controller.js:75`. A malformed scan result then flows into `logMeal` |
| Body photos stored or logged | NOT REPRODUCIBLE | `transformation.controller.js` sends the photo to Gemini and Stability and returns the result. It is not written to Cloudinary or MongoDB and is not logged (the logs at `:27`, `:112`, `:139`, `:150` contain no image data). **Food** photos are stored on every scan and the URL is logged (`foodai.controller.js:386-387`) |
| Raw error text returned by AI chat | CONFIRMED | `rag.routes.js:99`: `"AI Error: " + error.message`, which includes upstream SDK error text |

Also: `rag.service.js:26,98` builds a new client per call and makes two paid calls per chat message; `analyzeTransformation` always labels the image `image/jpeg` (`:69`).

**Fix design.** Build the Stability prompt on the server from an enum `{ goal, timeline }`; do not accept `prompt` from the client. Add a per-user daily quota collection (`AiUsage { user, feature, day, count }`, atomic `$inc` with a conditional filter) and key the limiters on `req.user._id` (mount them after `protect`). Parse every model response with a zod schema and return 502 on mismatch. Replace `rag.routes.js:99` with a generic message. Remove the URL log.

### 24. `error.message` returned to clients — CONFIRMED

Count of response statements that send `error.message` / `err.message` to the client, per file:

| File | Count |
|---|---|
| `backend/modules/schedule/schedule.controller.js` | 11 |
| `backend/modules/trainers/trainer.controller.js` | 11 |
| `backend/modules/admin/admin.controller.js` | 10 |
| `backend/modules/manager/manager.controller.js` | 8 |
| `backend/modules/auth/auth.controller.js` | 7 |
| `backend/modules/users/user.controller.js` | 7 |
| `backend/modules/workout/workout.controller.js` | 7 |
| `backend/modules/payouts/payout.controller.js` | 4 |
| `backend/modules/rag/rag.routes.js` | 4 |
| `backend/modules/notifications/notification.controller.js` | 3 |
| `backend/modules/payment/payment.controller.js` | 3 |
| `backend/modules/reports/report.controller.js` | 3 |
| `backend/modules/video/session.controller.js` | 3 |
| `backend/modules/admin/audit.controller.js` | 1 |
| `backend/server.js` (global handler, `:150-157`) | 1 |
| **Total** | **83** |

Files that already return fixed strings: `chat.controller.js`, `nutrition.controller.js`, `progress.controller.js`, `foodai.controller.js`, `transformation.controller.js`.

**Code path.** These messages carry Mongoose cast and validation text (field names, model names, submitted values), duplicate-key details (index and collection names), Razorpay and Cloudinary SDK errors, and `TypeError` text when `req.body` is undefined. The global handler additionally sends `err.stack` whenever `NODE_ENV` is not exactly `production` (N8).

**Fix design.** Add `backend/shared/utils/AppError.js` (`status`, `publicMessage`) and one error middleware in `server.js` that logs the full error with a request id and returns `publicMessage` for `AppError`, mapped messages for zod, `CastError` and code 11000, and a fixed "Internal server error" otherwise. Because Express 5 forwards rejected promises, controllers can drop their try/catch and throw.

### 25. Rate limiting, helmet, CORS, env validation, health — CONFIRMED

**Rate limit coverage**

| Routes | Limiter | Key |
|---|---|---|
| POST `/api/auth/register`, `/verify-otp`, `/login`, `/google` | `authLimiter`: 15 min, 10 in production, 100 otherwise; one shared counter for all four (`auth.routes.js:11-15`) | IP |
| POST `/api/auth/forgot-password`, `/reset-password` | `passwordLimiter`: 5 per hour, shared (`auth.routes.js:18-22`) | IP |
| POST `/api/trainers/complete-registration`, PUT `/api/trainers/resubmit` | `trainerLimiter`: 500 per 15 min (`trainer.routes.js:20-24`) | IP |
| POST `/api/food-ai/generate-diet`, `/analyze-image` | `foodAiLimiter`: 15 per 15 min (`foodai.routes.js:15-21`) | IP |
| POST `/api/transformation/analyze`, `/generate-image` | `transformationLimiter`: 10 per 15 min (`transformation.routes.js:9-15`) | IP |
| POST `/api/ai/chat` | `aiChatLimiter`: 20 per 15 min, before `protect` (`rag.routes.js:10-16`, `:53`) | IP |
| **Everything else** | **None.** No global limiter in `server.js`. This includes `/api/auth/logout`, `/api/auth/me`, all `/api/payment/*` (order creation and the webhook), `/api/payouts/*`, `/api/chat/*`, `/api/reports`, `/api/schedule/*`, `/api/sessions/*`, `/api/users/*` (avatar upload), `/api/trainers` (public aggregation with `$lookup`), `/api/trainers/:id/review`, `/api/managers/notify`, `/api/progress/*`, `/api/nutrition/*`, `/api/food-ai/log`, and all Socket.IO events except a 500 ms gap on `send_message` |

All limiters use the default in-memory store: counters reset on restart and are per process.

**Helmet.** `server.js:77`: `helmet({ contentSecurityPolicy: false })`. The other defaults apply. For a JSON-only API the missing CSP matters little, but a strict API policy (`default-src 'none'; frame-ancestors 'none'`) costs nothing.

**CORS.** `server.js:61-65`, `81-87`. `http://localhost:5173` and `:5174` are always allowed, with credentials, in production too. Only one `FRONTEND_URL`. Requests with no `Origin` are allowed (needed for the webhook and server-to-server calls). A disallowed origin throws an `Error`, which the global handler turns into a 500 (with a stack outside production). The same list is used for Socket.IO (`:68-74`).

**Env validation.** `server.js:38-50` requires four variables and exits only when `NODE_ENV === 'production'`; otherwise it logs and continues. Not validated: `NODE_ENV` itself, `FRONTEND_URL`, `RAZORPAY_WEBHOOK_SECRET`, `GEMINI_API_KEY`, `STABILITY_API_KEY`, `CLOUDINARY_*`, `EMAIL_*`, `GOOGLE_CLIENT_ID`. No minimum length for `JWT_SECRET`. See N6 for the load-order problem.

**Health.** `server.js:109-122`: unauthenticated, returns uptime, database state and memory figures.

**Fix design.** Add a global limiter (for example 300 per 15 min per IP) plus per-user limiters on writes, backed by a shared store when more than one instance runs. Build `allowedOrigins` from env only and include localhost only outside production; answer disallowed origins with `callback(null, false)`. Create `backend/config/env.js` that loads dotenv, parses `process.env` with zod (`JWT_SECRET` minimum 32, `NODE_ENV` enum, all provider keys) and exits on failure in every environment; import it first. Reduce `/api/health` to `{ status }` and move detail behind admin auth.

### 26. Audit log — CONFIRMED

- **Managers cannot be resolved.** `audit.model.js:13-17`: `performedBy` is `ref: 'User'`. Managers live in the `Manager` collection (`manager.model.js`), so `populate('performedBy', ...)` in `audit.controller.js:6` returns null for every manager action.
- **Wrong action.** `admin.controller.js:305`: `logAuditAction('SUSPEND_USER', ..., 'Deleted user account')`. The enum (`audit.model.js:7-11`) has no `DELETE_USER`.
- Also: `logAuditAction` swallows its own failures (`audit.logger.js:18-20`), so the action succeeds with no record; no IP, user agent or before/after values; `GET /audit-logs` returns the last 100 with no paging or filter.

**Every admin or manager mutating action**

| Action | Handler | Logged? |
|---|---|---|
| Approve trainer | `admin.controller.js:8-31` | Yes (`APPROVE_TRAINER`) |
| Reject trainer | `admin.controller.js:33-54` | Yes (`REJECT_TRAINER`) |
| Suspend trainer | `admin.controller.js:56-77` | Yes (`SUSPEND_TRAINER`) |
| Un-suspend trainer | via approve (`admin.controller.js:12-14`) | Only as `APPROVE_TRAINER` |
| Suspend / activate user | `admin.controller.js:276-295` | Yes (`SUSPEND_USER` / `ACTIVATE_USER`) |
| Delete user | `admin.controller.js:297-311` | Yes, under the wrong action |
| Create manager | `manager.controller.js:18-49` | **No** (enum value `CREATE_MANAGER` is unused) |
| Update manager status | `manager.controller.js:51-68` | **No** |
| Delete manager | `manager.controller.js:70-82` | **No** (enum value `DELETE_MANAGER` is unused) |
| Send notification to a user | `manager.controller.js:135-166` | **No** |
| Resolve report | `report.controller.js:46-60` | **No** (enum value `RESOLVE_REPORT` is unused) |
| Process or reject payout | `payout.controller.js:130-168` | **No** |
| Create plan as admin | `workout.controller.js:11-60` | **No** |

**Fix design.** `audit.model.js`: add `performedByModel: { enum: ['User', 'Manager'] }` and use `refPath`; add `DELETE_USER`, `UPDATE_MANAGER`, `SEND_NOTIFICATION`, `PROCESS_PAYOUT`, `REJECT_PAYOUT`, `UNSUSPEND_TRAINER`; add `ip`, `userAgent`, `meta`. `audit.logger.js`: take `req` and derive the actor and model from `req.user`. Write the audit row in the same transaction as the action for destructive operations. Add the missing calls from the table.

### 27. Frontend — PARTLY

| Sub-claim | Status | Evidence |
|---|---|---|
| User object in localStorage | CONFIRMED | `frontend/src/shared/context/AuthContext.jsx:15`, `29`, `71`, `86`, `105`, `114` (key `fitforge_user`). It holds the full `/auth/me` response: name, email, role, tier, body metrics, measurements, weight history. The role is re-fetched before routes render (`:22-38`, `:132`), so it is not an authorisation bypass; it is health-related personal data readable by any script on the origin and left on shared machines if `/auth/me` fails at logout time |
| Unvalidated redirect params | NOT REPRODUCIBLE | A `?redirect=` value is **written** at `frontend/src/features/client/sections/PricingSection.jsx:281`, but no page reads it: login and register navigate to fixed paths (`LoginPage.jsx:39-42`, `RegisterPage.jsx:208,370`), and `state.from` set by `ProtectedRoute.jsx:17` is never consumed. The only dynamic navigation is `SocketContext.jsx:37,96`, which prefixes a fixed path to a socket-supplied `senderId` (same-origin; spoofable through finding 4) |
| `frontend/copy_images.js` | CONFIRMED | A leftover CommonJS script with hardcoded absolute paths into a local user profile and an IDE cache directory. It discloses the local username and directory layout and does nothing for the build. Delete it |
| `vite server.fs.strict` | CONFIRMED | `frontend/vite.config.js:15-17`: `strict: false`. The dev server will serve files outside the project root through `/@fs/`. Dev only, but it matters whenever the dev server is reachable from the network. Remove the block |
| Hardcoded TURN credentials | CONFIRMED | `frontend/src/features/client/pages/GroupSessionPage.jsx:41-50` and `frontend/src/shared/components/VideoCallModal.jsx:11-20`: username and credential for a public open relay service, in source and therefore in the bundle. Not a private secret, but call media is relayed through an unauthenticated third party with no guarantees |

Also noted: `frontend/.env.example:2` contains what looks like a real Google OAuth client id (a public identifier, not a secret), and it is named `GOOGLE_CLIENT_ID` while `frontend/src/main.jsx:9` reads `VITE_GOOGLE_CLIENT_ID`.

**Fix design.** Store nothing, or only `{ _id, role }`, in localStorage and keep the profile in memory. Either remove the `redirect` parameter or consume it through a helper that accepts only paths starting with a single `/` from an allow-list. Serve ICE servers from an authenticated endpoint (`GET /api/rtc/ice`) that returns short-lived TURN credentials from a provider account.

### 28. Skipped (dependency audit is run separately)

### 29. Cookies, socket URL, CSRF — CONFIRMED (CSRF exposure is low)

**Every place a cookie is set or cleared**

| Location | httpOnly | secure | sameSite | domain | path | maxAge |
|---|---|---|---|---|---|---|
| `auth.controller.js:227-233` (login) | true | `NODE_ENV === 'production'` | strict | not set (host-only) | `/` | 7 days |
| `auth.controller.js:389-395` (google) | true | same | strict | not set | `/` | 7 days |
| `auth.controller.js:270-275` (logout clear) | true | same | strict | not set | `/` | n/a |

No other cookie is set anywhere. Observations: `secure` depends on `NODE_ENV` being exactly `production`, so a deployment that forgets it sends the session cookie without `Secure`. The name has no `__Host-` prefix. All roles share the same 7-day lifetime (finding 20). Logout clears the cookie but the JWT stays valid until expiry (no server-side revocation). The socket handshake extracts the token with `/jwt=([^;]+)/` (`server.js:172`), which also matches a cookie whose name merely ends in `jwt`.

**Socket URL derivation.** `frontend/src/shared/context/SocketContext.jsx:71`: `const socketUrl = API.replace('/api', '')`.

- `String.replace` with a string replaces the **first** occurrence. For an API URL whose host starts with `api.` (the production rewrite target in `frontend/vercel.json` is such a host), the first `/api` is inside `//api.`, so the result is a broken URL.
- With `VITE_API_URL` unset, `API` is `/api` and the socket URL is the empty string, meaning the frontend origin. `frontend/vercel.json` rewrites only `/api/*` and `frontend/vite.config.js:8-14` proxies only `/api`, so `/socket.io` reaches neither backend.
- If the frontend and API are on different registrable domains, a `SameSite=Strict` cookie is not sent on API or socket requests at all. That tends to be "fixed" by switching to `SameSite=None`, which would open the CSRF exposure described below.

**CSRF exposure.** No CSRF token and no `Origin` check exist. Today the exposure is low because: the cookie is `SameSite=Strict`; only `application/json` bodies are parsed, so a cross-site form post leaves `req.body` undefined and handlers fail; PUT, PATCH and DELETE need a CORS preflight that the origin list refuses. What remains: `POST /api/auth/logout` (no auth, no body) can be triggered cross-site; any other application on a **sibling subdomain** is same-site and bypasses `SameSite`; and several state-changing routes need no body at all (`PUT /api/admin/users/:id/suspend`, `PUT /api/admin/trainers/:id/approve`, `DELETE /api/admin/users/:id`), so they depend entirely on the cookie attributes staying as they are.

**Fix design.** Add `SOCKET_URL`/`VITE_SOCKET_URL` (or derive with `new URL(API, window.location.origin).origin`). Set cookie options from one helper (`backend/shared/utils/cookies.js`) with `secure` true unless an explicit dev flag is set, name `__Host-jwt` in production. Add an `Origin`/`Sec-Fetch-Site` check middleware for all non-GET requests (allow only the configured origins; exempt the webhook), which keeps the app safe even if `SameSite` is later relaxed.

---

## NEW FINDINGS

Severity scale: critical, high, medium, low.

### N1. A single payment can be credited any number of times — critical

`backend/modules/payment/payment.controller.js:135` (idempotency only when `status === 'successful'`), `:224-227` and `:345-348` (failure branch):

```js
await Payment.findOneAndUpdate({ razorpayOrderId: razorpay_order_id }, { status: 'failed' })
```

The failure branch has no `status: 'pending'` condition and no ownership check, so it downgrades a **successful** payment to `failed`. Sequence for a client who has paid once and holds a valid `(order_id, payment_id, signature)`:

1. `POST /api/payment/verify` with the valid triple: payment becomes `successful`, the trainer is credited 95%.
2. `POST /api/payment/verify` with the same order id and a wrong signature: payment becomes `failed`.
3. `POST /api/payment/verify` with the valid triple again: status is not `successful`, so the transaction at `:149-191` runs again and credits the trainer a second time.

Steps 2 and 3 can be repeated without limit. A client and a trainer acting together (or one person with two accounts) can inflate `earnings.balance` from one minimum-price payment and then withdraw it through `POST /api/payouts/request`. The same loop on `/trainer-subscription/verify` (`:314`, `:345-348`) adds 30 days per iteration for one payment. Independently, any authenticated user who learns an order id can mark another user's successful payment as failed, which corrupts revenue reports and trainer transaction lists.

**Fix.** Never write `failed` from the verify endpoints (a bad signature proves nothing about the payment); at most `updateOne({ razorpayOrderId, user: req.user._id, status: 'pending' }, ...)`. Make fulfilment a conditional `pending -> successful` transition as in finding 14, so a payment can be fulfilled exactly once.

### N2. A manager can take over any account, including admins — high

`backend/modules/admin/admin.controller.js:181-194` and `:203-204`; route `admin.routes.js:18` (admin, manager).

`getAllUsers` selects `-password` only, so each user row includes `otp`, `otpExpiry`, `resetPasswordToken` and `resetPasswordExpiry`. The filter starts as `{ role: { $ne: 'admin' } }`, but `?role=admin` replaces it (`filter.role = targetRole`), so admins are listable too. A manager calls `POST /api/auth/forgot-password` for an admin's email, reads the fresh token from `GET /api/admin/users?role=admin`, and calls `POST /api/auth/reset-password`. `limit` is also unbounded (`:176`).

**Fix.** Use an explicit allow-list projection (`name email role status subscriptionTier createdAt lastActive avatar`). Never let the query replace the admin exclusion (build the filter with `$and`). Clamp `limit`. Hashing tokens (finding 1) makes a leaked value useless as well. Consider `select: false` on `password`, `otp`, `resetPasswordToken` in `user.model.js` so no future query returns them by accident.

### N3. Any logged-in user can shut the server down with one socket packet — high

`backend/server.js:196-204` (`data.chatId` with `data` undefined), `:211`, `:227-253`, `:256`, `:280`, `:293-314` (parameter destructuring of an undefined payload), combined with `:385-388`:

```js
process.on('uncaughtException', (err) => { ...; gracefulShutdown('uncaughtException') })
```

Socket.IO does not catch exceptions thrown inside event listeners. Emitting, for example, `send_message` or `initiate_call` with no payload throws a `TypeError` inside the listener, which reaches `uncaughtException`, which closes the server and exits the process. Every user is disconnected until a supervisor restarts it, and the packet can be resent.

**Fix.** Register listeners through a wrapper (`const on = (ev, fn) => socket.on(ev, (...a) => { try { fn(...a) } catch (e) { log(e) } })`), validate each payload with zod before use, and default destructured parameters to `{}`. Keep the process-level handler for real faults.

### N4. Operator injection through JSON bodies beyond resetPassword — high

Same root cause as finding 1: ids and tokens taken from `req.body` without a type check.

| Location | Body | Effect |
|---|---|---|
| `workout.controller.js:13-22` | `clientId: { "$ne": null }` | `Plan.updateMany` deactivates every active plan on the platform; `Plan.create` then fails, but the damage is done. Any trainer-role or admin account |
| `payment.controller.js:224-227`, `:345-348` | `razorpay_order_id: { "$gt": "" }` plus any signature | String concatenation makes the signature check fail, then `findOneAndUpdate` marks an arbitrary payment `failed`. Any authenticated user; repeatable to walk the collection |
| `schedule.controller.js:277-287` | `slotId: { "$ne": null }` | Increments `bookedCount` on some open slot; `SlotBooking.create` then fails with a cast error and the seat is never released. Repeating it fills every open slot of every trainer |

Checked and not exploitable (a later cast error stops them with no side effect): `chat.controller.js` `receiverId`, `user.controller.js` `assignTrainer`, `payment.controller.js` `createOrder`, `manager.controller.js` `sendNotification`, `auth.controller.js` `verifyOTP`.

**Fix.** zod schemas with 24-hex id strings on these three routes first; `sanitizeFilter` globally.

### N5. Password hashes and tokens returned in API responses — medium

| Location | What is returned | To whom |
|---|---|---|
| `payment.controller.js:49-68` (createOrder, free branch) | Full `User` document (hash, `otp`, `resetPasswordToken`) | The caller (own data) |
| `payment.controller.js:136-144`, `:158-171` with `:213-217` (verifyPayment) | Full `User` document of `payment.user` | Whoever submits a valid signature triple (no owner check) |
| `admin.controller.js:291` (suspendUser) | Full target `User` document | Admin or manager |
| `admin.controller.js:203-204` (getAllUsers) | Everything except `password` | Admin or manager (N2) |
| `manager.controller.js:64` (updateManagerStatus) | Manager document with hash | Admin |

Also `authenticate.js:21,26` keeps `otp` and `resetPasswordToken` on `req.user` for every request. Nothing returns `req.user` today, but it is one careless `res.json(req.user)` away.

**Fix.** A `toPublicUser(user)` serializer used by every response, `select: false` on the secret fields, and an explicit projection in `protect`.

### N6. Environment variables are read before dotenv loads them — medium (to verify in the running app)

ES module imports are evaluated before the importing file's body. `server.js:35` calls `dotenv.config()` after all imports have run. These read `process.env` at import time:

- `backend/modules/auth/auth.routes.js:10`: `isDev = process.env.NODE_ENV !== 'production'`, which sets the auth limiter to 100 instead of 10.
- `backend/modules/auth/auth.service.js:6-12`: the mail transporter's credentials.
- `backend/modules/auth/auth.controller.js:323`: `new OAuth2Client(process.env.GOOGLE_CLIENT_ID)`.

When variables come from the real process environment (a hosting dashboard) this is harmless. When they come only from `backend/.env`, these three see `undefined`. `storage.service.js:7` and `rag.service.js:7` call `dotenv.config()` themselves, which suggests the problem was met before. This could not be confirmed without running the app.

**Fix.** A single `backend/config/env.js` imported as the first line of `server.js` (or start with `node --env-file=.env` / `-r dotenv/config`), and read env values inside functions, not at module top level.

### N7. `trust proxy` is set unconditionally; limiters are in-memory — medium

`backend/server.js:58`: `app.set('trust proxy', 1)`. When the app is reachable without exactly one trusted proxy in front (direct exposure, or two proxy hops), the client controls or shares the IP that every limiter keys on: either each request can present a new `X-Forwarded-For` value and bypass all limits, or all users share one bucket. Combined with the default memory store, limits also reset on every restart.

**Fix.** Set the value from env to match the real topology, and key authenticated limiters on the user id.

### N8. Stack traces and insecure defaults when `NODE_ENV` is not exactly `production` — medium

`backend/server.js:150-157` returns `err.stack` unless `NODE_ENV === 'production'`. The same test controls the `Secure` cookie flag (`auth.controller.js:229`), the auth limiter size, the morgan format and whether missing secrets stop the boot (`server.js:47-49`). One forgotten variable switches all of them to the unsafe side at once. Errors that reach the global handler include multer rejections, CORS rejections and JSON parse errors.

**Fix.** Default to production behaviour and require an explicit `NODE_ENV=development` for the relaxed mode; never send stacks to clients.

### N9. Legacy `/api/sessions` module: no entitlement check, arbitrary times, wrong-model lookups — medium

`backend/modules/video/session.controller.js`:

- `:61-108` `bookSession`: no tier check; `startTime` is any date (past, far future, off-grid), so the "available slots" list is not enforced; unlimited bookings per client; `notes` unbounded; double-booking check is read-then-write.
- `:79-82`: `User.findById(trainerId)` where `trainerId` is a `Trainer` document id, so the wellness-coach block never triggers.
- `:119-121` `getMySessions`: for trainers it filters `trainerId: req.user._id` (a user id against a field holding trainer ids), so trainers always get an empty list.
- `:105`: a placeholder meeting link built with `Math.random()`.

**Fix.** Retire this module in favour of `/api/schedule` if it is superseded; otherwise apply the same rules as finding 11 and fix the two lookups to use `Trainer`.

### N10. Unbounded result sets — medium

No pagination or cap on: `GET /api/admin/trainers` (`admin.controller.js:85-89`), `GET /api/admin/revenue` (all successful payments loaded and reduced in Node, `:315-322`), `GET /api/payment/admin/subscriptions` (`payment.controller.js:503-510`), `GET /api/payouts/all` (`payout.controller.js:116-119`), `GET /api/reports` (`report.controller.js:28-35`), `GET /api/managers/trainers` (`manager.controller.js:174-176`), public `GET /api/trainers` (`trainer.controller.js:117`), `GET /api/trainers/unread-messages` (`:471-478`), `GET /api/chat/conversations` (`chat.controller.js:98-102`), `GET /api/food-ai/history` (`foodai.controller.js:495`, with base64 images, finding 21), `GET /api/progress` (`progress.controller.js:87`, all workout logs), `GET /api/progress/exercise-stats/:name` (`:411-414`), `GET /api/trainers/earnings` and `GET /api/payment/trainer-transactions` (all payments). Caller-controlled and unclamped: `limit` in `admin.controller.js:176` and `chat.controller.js:143`.

**Fix.** One `parsePagination(query, { maxLimit })` helper; aggregate revenue in MongoDB.

### N11. Trainer profile can be created through the update route; numbers unvalidated — medium

`backend/modules/trainers/trainer.controller.js:308-312`: `findOneAndUpdate({ userId }, updateData, { new: true, upsert: true })`. A trainer-role user with no profile gets one created by `PUT /api/trainers/profile`, with no certificates and without the registration flow. An approved trainer can change bio, photo and prices with no re-review and no bounds (`:296-301`; sending one price resets the other to 0). `completeTrainerRegistration` (`:189-205`) stores `experience` and prices as received.

**Fix.** Remove `upsert`; return 404 when no profile exists; validate and bound all numbers; update prices field by field.

### N12. `getTrainerMonitorDetails` populates a path that does not exist — low

`backend/modules/manager/manager.controller.js:219-222`: `.populate('adminId', 'name')`, but `AuditLog` has `performedBy`, not `adminId`. With Mongoose's default `strictPopulate` this throws, so the endpoint returns 500 (with the error text) for every trainer that has a user. Functional bug that also hides the audit trail from the monitoring page.

**Fix.** Populate `performedBy` (after the `refPath` change in finding 26).

### N13. Manager notifications: arbitrary content to any user, unlogged — low

`backend/modules/manager/manager.controller.js:135-166`. Title and body are free text with no length cap, delivered in-app and over the socket as a "system" notification to any user id (including admins and trainers), with no audit record. Useful for internal phishing by a compromised or rogue manager account.

**Fix.** Length caps, a rate limit, an audit entry, and a visible "from support" marker.

### N14. Reports can be filed without limit against any trainer — low

`backend/modules/reports/report.controller.js:8-15`. Any client can report any trainer id any number of times; `details` is unbounded; the trainer's existence is not checked. This floods the manager queue.

**Fix.** Require a relationship (current or past assignment), one open report per client and trainer, a length cap and a limiter.

### N15. Nutrition: a document per arbitrary date; NaN index — low

`backend/modules/nutrition/nutrition.controller.js:25-33`: a GET creates a log for any syntactically valid date, so one user can create an unlimited number of documents. `:73-83`: a non-numeric `mealIndex` gives `NaN`, passes both comparisons and throws on `log.meals[NaN].items` (500).

**Fix.** Do not create on GET (return an empty default), restrict dates to a sane window, and check `Number.isInteger(parsedIndex)`.

### N16. Enumeration through login and register responses — low

`auth.controller.js:197-199` returns "Please verify your email first" before the password is checked, which confirms that the address is registered. `:188-193` skips bcrypt for unknown emails, so response time separates known from unknown accounts. `:33` confirms existing emails on register. (Forgot-password is covered in finding 17.)

**Fix.** Check the password first and return one generic message; run a dummy bcrypt compare for unknown emails.

### N17. `createManager`: no password rule, no cross-collection email check — low

`backend/modules/manager/manager.controller.js:23-41`. A one-character password is accepted. The duplicate check runs before the email is lowercased and looks only at `Manager`. If a `User` with the same email exists, `login` finds the `User` first (`auth.controller.js:185-195`) and the manager can never sign in.

**Fix.** Shared password schema; normalise the email before the lookup; reject emails that exist in `User`.

### N18. Express 5: `req.body` is undefined when no JSON body is sent — low

Handlers destructure `req.body` directly (for example `auth.controller.js:72`, `105`, `133`, `182`, `330`; `payment.controller.js:18`, `107`; `schedule.controller.js:13`, `243`). A request with no body or a non-JSON content type throws `TypeError: Cannot destructure property ...`, which the surrounding try/catch returns to the client as a 500 with that text (finding 24). Not exploitable beyond noise and information leakage. `req.query` is never assigned to (checked), so the Express 5 read-only query pitfall does not occur. Rejected promises outside try/catch (for example `mongoose.startSession()` at `trainer.controller.js:156`, `223`) are forwarded to the global handler by Express 5, so there are no hanging requests.

**Fix.** The validation middleware from finding 1 should treat a missing body as `{}` and fail with 400.

### N19. Mass assignment: every instance — low

No handler spreads `req.body` into a model (checked). Nested objects and arrays that are passed through unfiltered, limited only by the Mongoose schema:

- `workout.controller.js:31` (`nutritionTargets`), `:40` (`w.exercises`, including `isCompleted`), `:51` (`d.meals`).
- `progress.controller.js:59` (`{ ...measurements }` spread into the sub-document), `:64-66` (`strengthLog` object stored as sent, including `estimated1RM` and `volume`).
- `foodai.controller.js:427-433` (`macros`, `imageUrl`), `:337-341` (`height`, `weight`, `age` copied into `bodyMetrics` unvalidated).
- `user.controller.js:94-96` (`preferredLanguage`, `languagesSpoken`), `:140-149` (`gender`, `activityLevel`, `goal`).
- `trainer.controller.js:186-187`, `:259-260`, `:289-293` (`specialties`, `languagesSpoken` arrays).
- `report.controller.js:10-15` (`reason` is enum-checked by the schema; `details` free).

None of these reaches a privileged field (`role`, `status`, `subscriptionTier`, `earnings`). They matter for data quality and size (finding 22).

### N20. Things checked and found clean

- **Missing auth middleware:** none. The only unauthenticated routes are `/`, `/api/health`, `/api/auth/*` (except `/me`), `GET /api/trainers`, `GET /api/trainers/:id` and `POST /api/payment/webhook`.
- **IDOR on param routes (ownership verified in the handler):** `GET /api/users/:id` (`user.controller.js:188-202`), `PUT /api/notifications/:id/read`, `GET|DELETE /api/ai/chat/history/:chatId`, `DELETE /api/progress/workouts/:id`, `GET /api/progress/:clientId`, `GET /api/workouts/plan/:clientId`, `PATCH /api/workouts/toggle-*`, `PATCH /api/schedule/slots/:slotId/cancel`, `GET /api/schedule/bookings/slot/:slotId`, `PATCH /api/schedule/bookings/:bookingId/respond|cancel`, `GET /api/schedule/slots/:slotId/verify-access`, `PUT /api/chat/mark-read/:senderId`, `/api/nutrition/:date/*`. Param routes that fail the ownership test are findings 6, 8, 9, 10, 11 and 14.
- **SSRF:** none. The only outbound fetch uses a fixed URL (`transformation.controller.js:128`); no handler fetches a client-supplied URL.
- **Path traversal:** none. No static file serving; `storage.service.js:79-82`, `:98-101` use `path.basename` and a prefix check (and `getSecureFileStream` is unused).
- **ReDoS:** every `$regex` built from input goes through `escapeRegex` except `progress.controller.js:373` (finding 22).
- **Secrets in source:** none in tracked backend code. The seed script's shared password (finding 5), the public relay credentials (finding 27) and the Google client id in `frontend/.env.example` are the only literals. `.env` files are git-ignored.
- **Webhook signature:** correct. HMAC over the raw bytes captured at `server.js:92-94`, constant-time compare with a length check (`payment.controller.js:415-424`), and a missing secret fails closed with 500 (`:394-398`). Remaining issues are the fulfilment logic (finding 14, N1) and the absence of event-id de-duplication.
- **JWT:** a missing `JWT_SECRET` makes `jwt.sign` throw (no weak fallback). Role and status are read from the database on each HTTP request, not from the token. Gaps: algorithm not pinned and no revocation (finding 17), and the socket handshake trusts the token alone (finding 4).
- **PII in logs:** no passwords, tokens or OTPs are logged by the server. `foodai.controller.js:387` logs each uploaded image URL; morgan `combined` logs IPs and paths (reset tokens travel in the body, not the URL, on the API side). The seed script prints its password (finding 5).

---

## Suggested order of work

1. N1, finding 14 and finding 16 (money can be created or double-counted).
2. Finding 1 with N4 and N2 (account takeover and destructive injection).
3. N3 and finding 4 (crash and impersonation over sockets).
4. Findings 2, 3, 6, 7, 9, 11, 15 (authorisation gaps).
5. Findings 8, N5, 24 (data exposure).
6. Findings 12, 17 to 23, 25, 26, 29 and the remaining N items.
