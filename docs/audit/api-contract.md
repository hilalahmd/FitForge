# FitForge API contract audit

Static, read-only audit of every HTTP and socket call in `frontend/src` against the routes and controllers in `backend/`. Nothing was executed; every verdict comes from reading both the call site and the controller. Items that depend on runtime behaviour are marked UNVERIFIED with the reason.

- Frontend base URL: `frontend/src/shared/utils/api.js:3` (`VITE_API_URL || '/api'`). Paths below are shown without the `/api` prefix on the frontend side and with it on the backend side.
- Backend mounts: `backend/server.js:125-142`.
- Auth middleware: `protect` (`backend/middleware/authenticate.js:9`, JWT cookie `jwt`, blocks `status: 'suspended'`), `restrictTo(...roles)` (`backend/middleware/authorize.js:6`).

## Baseline

The audit describes the backend as committed at `191df43` on branch `upgrade/security-ux-hardening`. While the audit was running, another process changed these backend files in the working tree without committing them: `middleware/authenticate.js`, `modules/auth/auth.service.js`, `modules/manager/manager.model.js`, `modules/users/user.model.js`, `validators/auth.schemas.js`, `package.json`, plus new untracked files (`app.js`, `config/env.js`, `middleware/csrf.js`, `middleware/rateLimits.js`, `middleware/validate.js`, `shared/http/`, `shared/security/`). This audit did not touch them. No route file or controller had changed when the audit finished, so the route and field findings below still apply. Three things to re-check once that work lands:

- Row 55 (password hash in the payment response): the uncommitted `user.model.js` marks `password`, `otp` and reset-token fields `select: false`, which would stop the leak.
- Rows 2 and 30 (trainer sign-up): the uncommitted `auth.schemas.js` adds a `registerCoachSchema`, which suggests a coach registration path is planned; the committed controller still forces `role = 'user'`.
- Row 64 (change password): the uncommitted schemas add `changePasswordSchema`, but no route uses it yet.

## Totals

| Metric | Count |
|---|---|
| Frontend HTTP call sites (rows in table 1) | 131 |
| Using `apiClient` | 7 |
| Using raw `fetch` | 124 |
| Verdict OK | 93 |
| Verdict MISMATCH | 38 |
| Backend routes with no frontend caller | 12 (plus `/`, `/api/health`, and the Razorpay webhook) |
| Frontend paths with no backend route | 5 (`POST /schedule/slots/generate`, `GET /schedule/slots/:id/bookings`, `POST /users/profile-image`, `POST /trainers/:id/report`, and `POST /auth/reset-password` used as a change-password endpoint) |

No `axios` usage exists. `apiClient` is used only by `CertificatesPage`, `WorkoutPlansPage` and `DietPlansPage`.

---

## 1. Frontend calls

Abbreviations: `P` = `protect`, `R(a,b)` = `restrictTo('a','b')`, T/WC = `trainer`/`wellness_coach`. "raw" = raw `fetch`.

### 1.1 Shared context and services

| # | Frontend file:line | Method + path called | Backend route matched | Fields sent vs fields backend reads | Fields read vs fields backend returns | Client | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | shared/context/AuthContext.jsx:22 | GET /auth/me | GET /api/auth/me, P (auth.controller.js:279) | none | Reads whole object as the user. Returns the user document plus `trainerStatus`, `rejectionReason`, flattened `assignedTrainer {_id,name,trainerUserId,profilePhoto}` | raw | OK |
| 2 | shared/context/AuthContext.jsx:44 | POST /auth/register | POST /api/auth/register, authLimiter + zod `registerSchema` (auth.controller.js:13) | Sends `name,email,password,role`. Backend reads `name,email,password` and hard-codes `role = 'user'` (auth.controller.js:29) | Reads `userId`, `message`, `errors`. Returns `success,message,userId` | raw | MISMATCH: `role` is ignored, so trainer sign-up creates a `user` account (see row 30) |
| 3 | shared/context/AuthContext.jsx:53 | POST /auth/verify-otp | POST /api/auth/verify-otp, authLimiter (auth.controller.js:131) | `userId, otp`, same as backend | Callers compare `message === 'Email verified successfully'`; backend returns that string | raw | OK |
| 4 | shared/context/AuthContext.jsx:62 | POST /auth/login | POST /api/auth/login, authLimiter + zod (auth.controller.js:180) | `email,password` | Reads `user`, `message`; pages read `user.role`, `user.trainerStatus`, `user.rejectionReason`. All returned | raw | OK |
| 5 | shared/context/AuthContext.jsx:77 | POST /auth/google | POST /api/auth/google, authLimiter (auth.controller.js:328) | `credential` | Reads `user`, `message` | raw | OK at contract level; see the Google client ID check in section 5 |
| 6 | shared/context/AuthContext.jsx:92 | POST /auth/logout | POST /api/auth/logout (auth.controller.js:269) | none | nothing read | raw | OK |
| 7 | features/client/services/nutrition.service.js:6 | GET /nutrition/:date | GET /api/nutrition/:date, P (nutrition.controller.js:15) | param `date` YYYY-MM-DD | Callers read `success`, `log.meals[].items[]`, `log.waterIntake`, `log.waterGoal`. Returns `{success, log}` | raw | OK |
| 8 | features/client/services/nutrition.service.js:13 | POST /nutrition/:date/meal/:mealIndex | POST /api/nutrition/:date/meal/:mealIndex, P (nutrition.controller.js:47) | `name,calories,protein,carbs,fat`, same as backend | Reads `success`, `log.meals` | raw | OK. Returns 404 if the day's log was never created by a GET first; FoodAIPage:152 does not check the result |
| 9 | features/client/services/nutrition.service.js:23 | PUT /nutrition/:date/water | PUT /api/nutrition/:date/water, P (nutrition.controller.js:102) | `amount` | result ignored | raw | OK |
| 10 | features/client/services/nutrition.service.js:33 | PUT /nutrition/:date/water-goal | PUT /api/nutrition/:date/water-goal, P (nutrition.controller.js:135) | `goal` (backend requires >= 500; UI allows any value > 0) | result ignored | raw | OK. A goal below 500 ml is rejected with 400 and the UI does not show it |

Service callers: `getDailyLog` at ClientDashboardPage.jsx:115 and NutritionTrackerPage.jsx:264; `addMealItem` at NutritionTrackerPage.jsx:331 and FoodAIPage.jsx:152; `updateWaterIntake` at NutritionTrackerPage.jsx:93; `updateWaterGoal` at NutritionTrackerPage.jsx:105.

### 1.2 Admin pages

| # | Frontend file:line | Method + path called | Backend route matched | Fields sent vs fields backend reads | Fields read vs fields backend returns | Client | Verdict |
|---|---|---|---|---|---|---|---|
| 11 | features/admin/pages/AdminDashboardPage.jsx:34 | GET /admin/revenue | GET /api/admin/revenue, P, R(admin,manager) (admin.controller.js:313) | none | Reads `success`, `transactions[].planTier/_id/createdAt/amount`. All returned | raw | OK |
| 12 | features/admin/pages/AdminDashboardPage.jsx:55 | GET /admin/trainers | GET /api/admin/trainers, P, R(admin,manager) (admin.controller.js:83) | none | Reads array, `status`, `userId.name/email`, `_id` | raw | OK |
| 13 | features/admin/pages/AdminDashboardPage.jsx:56 | GET /admin/dashboard | GET /api/admin/dashboard, P, R(admin) (admin.controller.js:99) | none | Reads `totalUsers, activeTrainers, monthlyRevenue, commissionRevenue, subscriptionRevenue, recentRegistrations[].name/email/role`. Backend selects only `name role createdAt status` (admin.controller.js:157) | raw | MISMATCH: `recentRegistrations[].email` (AdminDashboardPage.jsx:218) is never returned |
| 14 | features/admin/pages/AdminDashboardPage.jsx:79 | PUT /admin/trainers/:id/approve | PUT /api/admin/trainers/:id/approve, P, R(admin,manager) (admin.controller.js:8) | no body, none needed | `res.ok` only | raw | OK |
| 15 | features/admin/pages/AuditLogsPage.jsx:15 | GET /admin/audit-logs | GET /api/admin/audit-logs, P, R(admin,manager) (audit.controller.js:3) | none | Reads array, `performedBy.name, targetUser.name, details, action, createdAt` | raw | OK |
| 16 | features/admin/pages/ManagerManagementPage.jsx:30 | GET /managers | GET /api/managers, P, R(admin) (manager.controller.js:9) | none | Reads array, `name,email,status,createdAt,_id` | raw | OK |
| 17 | features/admin/pages/ManagerManagementPage.jsx:72 | PUT /managers/:id | PUT /api/managers/:id, P, R(admin) (manager.controller.js:51) | Sends `name, status`. Backend reads only `status`. Status option `inactive` (line 280) is not in the Manager enum `['active','suspended']` (manager.model.js:25) | Reads `message` | raw | MISMATCH: name edits are silently dropped; choosing "Inactive" fails validation and returns 500 |
| 18 | features/admin/pages/ManagerManagementPage.jsx:89 | POST /managers | POST /api/managers, P, R(admin) (manager.controller.js:18) | Sends `name,email,password,status`. Backend reads `name,email,password` and forces `status: 'active'` | Reads `message` | raw | MISMATCH: `status` is ignored, so a manager created as "Inactive" is active |
| 19 | features/admin/pages/ManagerManagementPage.jsx:117 | DELETE /managers/:id | DELETE /api/managers/:id, P, R(admin) (manager.controller.js:70) | none | `res.ok`, `message` | raw | OK |
| 20 | features/admin/pages/PayoutManagementPage.jsx:20 | GET /payouts/all | GET /api/payouts/all, P, R(admin) (payout.controller.js:114) | none | Reads `success, payouts[]` with `trainerId.userId.name/email` (lines 75-76, 192), `paymentMethod` (line 92), `status === 'paid'`. Backend returns `trainer` (populated with `userId`), `bankDetails`, and status in `pending/processed/rejected` | raw | MISMATCH: `trainerId` should be `trainer`, so every row shows "Trainer / N/A"; `paymentMethod` does not exist |
| 21 | features/admin/pages/PayoutManagementPage.jsx:42 | PATCH /payouts/:id/process | PATCH /api/payouts/:id/process, P, R(admin) (payout.controller.js:130) | Sends `status: 'paid'` (line 211) or `'rejected'` (line 240). Backend accepts only `processed` or `rejected` (payout.controller.js:135); `adminRemarks` is never sent | Reads `success`; on failure nothing is shown | raw | MISMATCH: approving sends `'paid'`, gets 400, and the modal stays open with no message. Rejecting works |
| 22 | features/admin/pages/RevenueReportsPage.jsx:21 | GET /admin/revenue | GET /api/admin/revenue | none | Reads `stats.{grossRevenue,platformCommission,trainerPayouts,netRevenue}`, `reports[].{month,sub,wRev,ptRev,total,comm,net}`. All returned | raw | OK |
| 23 | features/admin/pages/SubscriptionManagementPage.jsx:20 | GET /payment/admin/subscriptions | GET /api/payment/admin/subscriptions, P, R(admin) (payment.controller.js:501) | none | Reads `success, subscriptions[].{client,trainer,plan,start,end,amt,status}, activeMembers`. All returned | raw | OK. The "Cancelled" filter can never match, since backend only produces Active or Expired |
| 24 | features/admin/pages/TrainerApprovalsPage.jsx:29 | GET /admin/trainers | GET /api/admin/trainers | none | Reads `status, userId.name/email, specialties, experience, certifications`. The doc modal reads `cert.name, cert.title, cert.issuingOrganization, cert.fileUrl` (lines 312-317). Backend `certifications` is `[String]` of URLs (trainer.model.js:11) | raw | MISMATCH: certificate viewer treats URL strings as objects, so no link ever renders |
| 25 | features/admin/pages/TrainerApprovalsPage.jsx:46 | PUT /admin/trainers/:id/approve | PUT /api/admin/trainers/:id/approve | none | `res.ok` | raw | OK |
| 26 | features/admin/pages/TrainerApprovalsPage.jsx:61 | PUT /admin/trainers/:id/reject | PUT /api/admin/trainers/:id/reject, P, R(admin,manager) (admin.controller.js:33) | `reason`, same as backend | `res.ok` | raw | OK |
| 27 | features/admin/pages/TrainerApprovalsPage.jsx:61 | PUT /admin/trainers/:id/suspend | PUT /api/admin/trainers/:id/suspend, P, R(admin,manager) (admin.controller.js:56) | `reason`, same as backend | `res.ok` | raw | OK |
| 28 | features/admin/pages/UserManagementPage.jsx:35 | GET /admin/users?page&limit&search&role&status | GET /api/admin/users, P, R(admin,manager) (admin.controller.js:173) | Query `page,limit,search,role,status`, same as backend | Reads `data[]`, `pagination.totalPages` | raw | OK. Role filter "Desk Managers" always returns nothing because managers live in the separate `Manager` collection |
| 29 | features/admin/pages/UserManagementPage.jsx:55 | PUT /admin/users/:id/suspend | PUT /api/admin/users/:id/suspend, P, R(admin,manager) (admin.controller.js:276) | none; backend toggles | `res.ok` | raw | OK |

### 1.3 Auth pages

| # | Frontend file:line | Method + path called | Backend route matched | Fields sent vs fields backend reads | Fields read vs fields backend returns | Client | Verdict |
|---|---|---|---|---|---|---|---|
| 30 | features/auth/pages/TrainerRegisterPage.jsx:154 | POST /trainers/complete-registration | POST /api/trainers/complete-registration, trainerLimiter, P, R(T,WC), multer fields `profilePhoto`(1), `certifications`(5) (trainer.controller.js:155) | FormData: `userId` (ignored), `bio, experience, wellnessPrice, personalPrice, specialties[], languagesSpoken[], certifications` files. No `profilePhoto` sent (optional) | Reads `message` on error | raw | MISMATCH: the account was created by row 2 with role `user`, so `restrictTo('trainer','wellness_coach')` returns 403. No backend path ever sets a user's role to trainer, so trainer onboarding cannot complete |
| 31 | features/auth/pages/TrainerResubmitPage.jsx:45 | PUT /trainers/resubmit | PUT /api/trainers/resubmit, trainerLimiter, P, R(T,WC), multer (trainer.controller.js:222) | FormData: `bio, experience, certifications` files. Backend also accepts `specialties, languagesSpoken, wellnessPrice, personalPrice, profilePhoto` (all optional) | Reads `message` on error | raw | OK |
| 32 | features/auth/pages/RegisterPage.jsx:168 | PUT /users/profile | PUT /api/users/profile, P (user.controller.js:89) | `preferredLanguage` | result ignored | raw | OK |
| 33 | features/auth/pages/RegisterPage.jsx:174 | PUT /users/body-metrics | PUT /api/users/body-metrics, P (user.controller.js:133) | `height,weight,age,gender,activityLevel,goal`; backend also reads `goalWeight, calorieTarget` | result ignored | raw | OK |
| 34 | features/auth/pages/ForgotPasswordPage.jsx:24 | POST /auth/forgot-password | POST /api/auth/forgot-password, passwordLimiter (auth.controller.js:103) | `email` | Compares `message === 'Password reset link sent to your email'`; matches | raw | OK |
| 35 | features/auth/pages/ResetPasswordPage.jsx:37 | POST /auth/reset-password | POST /api/auth/reset-password, passwordLimiter (auth.controller.js:70) | `token, password`, same as backend | Compares `message === 'Password reset successful'`; matches | raw | OK |

### 1.4 Client components (workout tracker)

| # | Frontend file:line | Method + path called | Backend route matched | Fields sent vs fields backend reads | Fields read vs fields backend returns | Client | Verdict |
|---|---|---|---|---|---|---|---|
| 36 | features/client/components/workout-tracker/CustomExerciseModal.jsx:25 | POST /progress/exercises/custom | POST /api/progress/exercises/custom, P (progress.controller.js:358) | `name,muscle,equipment`, same as backend | Reads `success, exercise, message` | raw | OK |
| 37 | features/client/components/workout-tracker/ExerciseHistoryModal.jsx:39 | GET /progress/exercise-stats/:name | GET /api/progress/exercise-stats/:name, P (progress.controller.js:404) | param `name` (URL-encoded) | Reads `success, stats.history`, etc. | raw | OK |
| 38 | features/client/components/workout-tracker/HevyWorkoutSection.jsx:90 | GET /progress/exercises | GET /api/progress/exercises, P (progress.controller.js:330) | none | Reads `success, exercises[]` | raw | OK |
| 39 | features/client/components/workout-tracker/HevyWorkoutSection.jsx:91 | GET /progress/workouts | GET /api/progress/workouts, P (progress.controller.js:296) | none | Reads `success, workouts[]` | raw | OK |
| 40 | features/client/components/workout-tracker/HevyWorkoutSection.jsx:92 | GET /workouts/today | GET /api/workouts/today, P, R(client,user) (workout.controller.js:63) | none | Reads `success, data` | raw | OK |
| 41 | features/client/components/workout-tracker/HevyWorkoutSection.jsx:311 | POST /progress/workouts | POST /api/progress/workouts, P (progress.controller.js:150) | Spreads `activeWorkout` plus `durationMinutes: 1` (hard-coded, line 306) and `endTime`. Backend reads `title,date,startTime,endTime,durationMinutes,exercises,notes` | Reads `success, workout, prBadges` | raw | OK at contract level. Every saved workout records a duration of 1 minute, which is a frontend bug |
| 42 | features/client/components/workout-tracker/HevyWorkoutSection.jsx:427 | DELETE /progress/workouts/:id | DELETE /api/progress/workouts/:id, P (progress.controller.js:313) | param | Reads `success, message` | raw | OK |

### 1.5 Client pages

| # | Frontend file:line | Method + path called | Backend route matched | Fields sent vs fields backend reads | Fields read vs fields backend returns | Client | Verdict |
|---|---|---|---|---|---|---|---|
| 43 | features/client/pages/AIAssistantPage.jsx:69 | GET /ai/chat/history | GET /api/ai/chat/history, P (rag.routes.js:19) | none | Reads `success, data[]` (`_id,title`) | raw | OK |
| 44 | features/client/pages/AIAssistantPage.jsx:90 | GET /ai/chat/history/:chatId | GET /api/ai/chat/history/:chatId, P (rag.routes.js:31) | param | Reads `data.messages[].text/role` | raw | OK |
| 45 | features/client/pages/AIAssistantPage.jsx:118 | DELETE /ai/chat/history/:chatId | DELETE /api/ai/chat/history/:chatId, P (rag.routes.js:42) | param | Reads `success` | raw | OK |
| 46 | features/client/pages/AIAssistantPage.jsx:154 | POST /ai/chat | POST /api/ai/chat, aiChatLimiter, P (rag.routes.js:53) | `message, chatId`, same as backend | Reads `answer, chatId, message` | raw | OK |
| 47 | features/client/pages/ChatListPage.jsx:22 | GET /chat/conversations | GET /api/chat/conversations, P (chat.controller.js:94) | none | Reads `success, data[].participants[]._id/name/role/profilePhoto/avatar, lastMessage.text/createdAt`. `profileImage` is never returned (harmless fallback); `unread` and `online` are hard-coded | raw | OK |
| 48 | features/client/pages/ChatWindowPage.jsx:35 | GET /chat/history/:otherUserId | GET /api/chat/history/:otherUserId, P (chat.controller.js:137) | param; backend also supports `page, limit` (default 20), which the UI never sends | Reads `success, data[], contact` | raw | OK. Only the latest 20 messages are ever loaded because there is no pagination UI |
| 49 | features/client/pages/ChatWindowPage.jsx:41 | PUT /chat/mark-read/:senderId | PUT /api/chat/mark-read/:senderId, P (chat.controller.js:216) | param | ignored | raw | OK |
| 50 | features/client/pages/ChatWindowPage.jsx:61 | PUT /chat/mark-read/:senderId | same as row 49 | param | ignored | raw | OK |
| 51 | features/client/pages/ChatWindowPage.jsx:97 | POST /chat/send | POST /api/chat/send, P (chat.controller.js:9) | `receiverId, text`, same as backend | Reads `success, data`. On 403 (free tier or not the assigned coach) the message silently disappears, because `data.message` is never shown | raw | OK |
| 52 | features/client/pages/CheckoutPage.jsx:83 | GET /trainers | GET /api/trainers, public (trainer.controller.js:12) | none | Reads `_id, userId.name, role, languagesSpoken, rating, reviewCount, specialties, pricing.wellnessMonthly, pricing.personalMonthly` (line 100), `profilePhoto`. Backend field is `pricing.personalTrainingMonthly` (trainer.model.js:33) | raw | MISMATCH: `pricing.personalMonthly` does not exist, so the PT price always displays 2499 while the backend charges `max(personalTrainingMonthly, 2499)` |
| 53 | features/client/pages/CheckoutPage.jsx:146 | POST /payment/create-order | POST /api/payment/create-order, P (payment.controller.js:16) | `plan, trainerId`, same names. `plan` comes from `location.state?.plan || 'wellness'` (line 26), but the only caller navigates with a query string `?trainerId=…&plan=…` (PricingSection.jsx:280) and plan ids `free/wellness/pt`. Backend accepts `free/wellness/personal_training` | Reads `message, amount, orderId, currency, user` | raw | MISMATCH: the query-string `trainerId` and `plan` are never read, so checkout always runs as `wellness` with the first listed coach. Even if read, `pt` is not a valid backend plan |
| 54 | features/client/pages/CheckoutPage.jsx:176 | GET /payment/key | GET /api/payment/key, P (payment.controller.js:236) | none | Reads `key` | raw | OK |
| 55 | features/client/pages/CheckoutPage.jsx:190 | POST /payment/verify | POST /api/payment/verify, P (payment.controller.js:105) | `razorpay_payment_id, razorpay_order_id, razorpay_signature`, same as backend | Reads `user, message`; stores `user` in localStorage through `updateSubscription`. Backend returns the raw populated User document with no `.select` (payment.controller.js:136, 158) | raw | MISMATCH: the response includes `password` hash, `otp` and reset-token fields, which the client persists in localStorage. The same applies to the free-plan branch of row 53 (payment.controller.js:49-68) |
| 56 | features/client/pages/ClientDashboardPage.jsx:114 | GET /workouts/today | GET /api/workouts/today, P, R(client,user) | none | Reads `success, data.exercises/title/_id, plan.nutritionTargets, diet.meals[]` | raw | OK |
| 57 | features/client/pages/ClientDashboardPage.jsx:116 | GET /progress/workouts | GET /api/progress/workouts, P | none | Reads `success, workouts[].date/createdAt` | raw | OK |
| 58 | features/client/pages/ClientDashboardPage.jsx:197 | GET /schedule/bookings/my | GET /api/schedule/bookings/my, P, R(user) (schedule.controller.js:329) | none | Reads `success, data[].status, slotId.startTime, slotId._id` | raw | OK |
| 59 | features/client/pages/ClientDashboardPage.jsx:243 | PATCH /workouts/toggle-exercise | PATCH /api/workouts/toggle-exercise, P, R(client,user) (workout.controller.js:84) | `exerciseId, workoutId`, same as backend | Reads `success` | raw | OK |
| 60 | features/client/pages/ClientProfilePage.jsx:38 | GET /users/profile | GET /api/users/profile, P (user.controller.js:67) | none | Reads `data.profile.name/email/preferredLanguage/languagesSpoken/avatar` (lines 45-49), `data.bio`, `data.bodyMetrics.*`. Backend returns the user document at the top level; there is no `profile` wrapper and no `bio` field | raw | MISMATCH: `data.profile` is undefined, so line 45 throws and the page shows "Cannot read properties of undefined" with an empty form |
| 61 | features/client/pages/ClientProfilePage.jsx:74 | PUT /users/profile | PUT /api/users/profile, P (user.controller.js:89) | Sends `name, preferredLanguage, bio`. Backend reads `name, preferredLanguage, languagesSpoken` | `res.ok` only | raw | MISMATCH: `bio` is silently dropped (User has no bio field); the editable languages value is never sent |
| 62 | features/client/pages/ClientProfilePage.jsx:97 | PUT /users/body-metrics | PUT /api/users/body-metrics, P (user.controller.js:133) | Sends `height,weight,age,gender,activityLevel,goal`. Backend replaces the whole `bodyMetrics` object, including `goalWeight` and `calorieTarget` | `res.ok` only | raw | MISMATCH: saving wipes the stored `goalWeight` and `calorieTarget` (the latter is set by the diet generator) |
| 63 | features/client/pages/ClientProfilePage.jsx:122 | POST /users/profile-image | NONE. Backend route is POST /api/users/avatar, P, multer `single('avatar')` (user.routes.js:15) | FormData field `profileImage`; backend expects field `avatar` | Reads `data.avatar || data.imageUrl`; backend returns `{success, message, user}` with the URL at `user.avatar` | raw | MISMATCH: wrong path (404), wrong field name, wrong response field |
| 64 | features/client/pages/ClientSettingsPage.jsx:36 | POST /auth/reset-password | POST /api/auth/reset-password (auth.controller.js:70) | Sends `currentPassword, newPassword`. Backend reads `token, password` | Reads `message` | raw | MISMATCH: always 400 "Token and new password are required". There is no change-password endpoint, and this call also consumes the 5-per-hour reset limiter |
| 65 | features/client/pages/FoodAIPage.jsx:58 | GET /food-ai/history | GET /api/food-ai/history, P (foodai.controller.js:480) | none; backend supports optional `date` | Reads array | raw | OK |
| 66 | features/client/pages/FoodAIPage.jsx:84 | POST /food-ai/analyze-image | POST /api/food-ai/analyze-image, P, foodAiLimiter (foodai.controller.js:368) | `imageBase64` (data URI), same as backend | Reads `analysis.name/calories/macros`, `error || message` | raw | OK |
| 67 | features/client/pages/FoodAIPage.jsx:126 | POST /food-ai/log | POST /api/food-ai/log, P (foodai.controller.js:423) | `name, calories, macros, imageUrl` (the base64 preview, not the Cloudinary URL), same field names | Reads the saved meal object | raw | MISMATCH: the backend already inserts the meal into today's NutritionLog (foodai.controller.js:436-468) and the page then calls `addMealItem` again (FoodAIPage.jsx:152), so each scan is logged twice. The base64 image is also stored in MongoDB |
| 68 | features/client/pages/FreeDietPlanPage.jsx:111 | POST /food-ai/generate-diet | POST /api/food-ai/generate-diet, P, foodAiLimiter (foodai.controller.js:88) | `gender,age,height,weight,country,goal,dietPref,measurements{}`, same as backend | Reads `dietPlan.{dailyCalorieTarget,macros,estimatedBodyFatPercent,bodyFatNote,days[].day/meals[].name/time/items/calories/protein/carbs/fat,closingNote}`, `message`. Matches the fallback plan shape (foodai.controller.js:321-328). The AI-generated shape is UNVERIFIED because it depends on the model's JSON output | raw | OK |
| 69 | features/client/pages/GroupSessionPage.jsx:58 | GET /schedule/slots/:sessionId/verify-access | GET /api/schedule/slots/:slotId/verify-access, P (schedule.controller.js:533) | param | Reads `success, canJoin, message` | raw | OK when the id is a slot id. The chat "Video Call" button passes a user id instead (see section 5) |
| 70 | features/client/pages/LandingPage.jsx:84 | GET /trainers | GET /api/trainers, public | none | Reads `userId.name, role, specialties, pricing.wellnessMonthly, pricing.personalTrainingMonthly` | raw | OK |
| 71 | features/client/pages/MyCoachPage.jsx:96 | GET /sessions/slots | GET /api/sessions/slots, P, R(user) (session.controller.js:8) | none | Stores `data` in `availableSlots`, which is never rendered | raw | MISMATCH: legacy endpoint that returns synthetic slots (10:00/14:00/16:00 for three days) unrelated to the trainer's real `/schedule` slots; result is unused |
| 72 | features/client/pages/MyCoachPage.jsx:100 | GET /sessions/my-sessions | GET /api/sessions/my-sessions, P, R(user,trainer) (session.controller.js:117) | none | Reads `data[].startTime` for "sessions completed", "days until next", "streak" | raw | MISMATCH: reads the legacy `Session` collection, which nothing in the frontend writes to (`POST /sessions/book` has no caller). Real bookings are `SlotBooking` documents from `/schedule/bookings/my`, so the stats are always 0 / "-" |
| 73 | features/client/pages/MyCoachPage.jsx:116 | POST /trainers/:id/report | NONE. Backend route is POST /api/reports, P, R(user), body `reportedTrainer, reason, details` (report.controller.js:6) | Sends `reason, details`; trainer id is in the URL instead of `reportedTrainer` | Reads `success, message` | raw | MISMATCH: 404, the toast shows "Route not found" and no report is ever created |
| 74 | features/client/pages/MyCoachPage.jsx:145 | POST /trainers/:id/review | POST /api/trainers/:id/review, P, R(user) (trainer.controller.js:548) | `rating, comment`, same as backend | `res.ok`, `message` | raw | OK |
| 75 | features/client/pages/MyPlansPage.jsx:104 | GET /workouts/my-plan | GET /api/workouts/my-plan, P, R(client,user) (workout.controller.js:136) | none | Reads `success, workouts, diets` | raw | OK |
| 76 | features/client/pages/MyPlansPage.jsx:172 | POST /workouts/custom-day | POST /api/workouts/custom-day, P, R(client,user) (workout.controller.js:187) | Sends `title, dayNumber, exercises[].{name,sets,focus}`. Backend reads `name, sets, reps, weight`; `focus` is dropped | Reads `success, workout`; on failure it adds a local-only fallback day (line 184) | raw | MISMATCH: when the client has no active plan the backend creates one with no `trainerId` (required) and `type: 'custom'` (not in the enum `workout/diet/hybrid`, plan.model.js:4-8, 21-24), which fails validation with 500. The UI hides this with a fake local day that vanishes on reload |
| 77 | features/client/pages/MyPlansPage.jsx:208 | PATCH /workouts/toggle-exercise | PATCH /api/workouts/toggle-exercise | `exerciseId, workoutId` | Reads `success` | raw | OK |
| 78 | features/client/pages/MyPlansPage.jsx:235 | PATCH /workouts/toggle-meal | PATCH /api/workouts/toggle-meal, P, R(client,user) (workout.controller.js:110) | `dietId, mealId`, same as backend | Reads `success` | raw | OK |
| 79 | features/client/pages/NutritionTrackerPage.jsx:265 | GET /workouts/my-plan | GET /api/workouts/my-plan | none | Reads `success, plan.nutritionTargets, plan.title, diets` | raw | OK |
| 80 | features/client/pages/ProgressTrackerPage.jsx:342 | POST /progress | POST /api/progress, P (progress.controller.js:12) | `date, weight, bodyFat, measurements{chest,waist,hips,thigh,arm,neck}, strengthLog{exercise,weight,reps,sets,estimated1RM,volume}`, same as backend and model | Reads `success, message` | raw | OK |
| 81 | features/client/pages/ProgressTrackerPage.jsx:366 | GET /progress | GET /api/progress, P (progress.controller.js:80) | none | Reads `success, history, userMetrics, userMeasurements, userWeightHistory, workouts`. All returned | raw | OK |
| 82 | features/client/pages/SchedulePage.jsx:77 | GET /schedule/my-trainer-id | GET /api/schedule/my-trainer-id, P, R(user) (schedule.controller.js:389) | none | Reads `success, trainerUserId` | raw | OK |
| 83 | features/client/pages/SchedulePage.jsx:92 | GET /schedule/bookings/my | GET /api/schedule/bookings/my, P, R(user) | none | Reads `success, data[].status/slotId/rejectionReason/rebookUsed` | raw | OK |
| 84 | features/client/pages/SchedulePage.jsx:111 | GET /schedule/slots?trainerId&date | GET /api/schedule/slots, P, R(user) (schedule.controller.js:204) | Query `trainerId, date`, same as backend | Reads `success, data[].startTime/endTime` | raw | OK |
| 85 | features/client/pages/SchedulePage.jsx:132 | POST /schedule/bookings | POST /api/schedule/bookings, P, R(user) (schedule.controller.js:241) | `slotId, clientNote, isRebook`, same as backend | Reads `success, message` | raw | OK |
| 86 | features/client/pages/SchedulePage.jsx:163 | PATCH /schedule/bookings/:bookingId/cancel | PATCH /api/schedule/bookings/:bookingId/cancel, P, R(user) (schedule.controller.js:348) | param | Reads `success, message` | raw | OK |
| 87 | features/client/pages/TransformPreviewPage.jsx:21 | POST /transformation/generate-image | POST /api/transformation/generate-image, P, transformationLimiter (transformation.controller.js:86) | `prompt, originalImageBase64` (data URL from FileReader), same as backend | Reads `imageUrl` | raw | OK. Three of these fire at once per analysis against a 10-per-15-minute limiter, so the fourth analysis in a window is rate-limited |
| 88 | features/client/pages/TransformPreviewPage.jsx:216 | POST /transformation/analyze | POST /api/transformation/analyze, P, transformationLimiter (transformation.controller.js:4) | Sends `images{front,back,left,right}, goal, timeline`. Backend reads only `images.front` and `goal`; four base64 images share the 10 MB JSON body limit (server.js:91) | Reads `analysis.currentAnalysis.*` (present) and `timelines[key].projectedMuscleMass, fatLoss, workoutsPerWeek, weeklyCalories, weeklyProtein, milestones[], motivationNote` (lines 526-578). The backend prompt only requests `label, projectedBodyFat, keyChanges, imagePrompt` (transformation.controller.js:45-63) | raw | MISMATCH: `timeline` and three of the four required photos are ignored; seven displayed fields are never produced, so tiles show "—" or "undefined kcal". The route `/transform-preview` is public but the API needs a login, so logged-out users get 401 |

### 1.6 Manager pages

| # | Frontend file:line | Method + path called | Backend route matched | Fields sent vs fields backend reads | Fields read vs fields backend returns | Client | Verdict |
|---|---|---|---|---|---|---|---|
| 89 | features/manager/pages/ManagerApprovalsPage.jsx:25 | GET /admin/trainers | GET /api/admin/trainers, P, R(admin,manager) | none | Doc modal reads `c.name, c.issuingOrganization, c.fileUrl` (lines 201-205) on `certifications`, which is `[String]` | raw | MISMATCH: certificate viewer shows placeholders and no link, same as row 24 |
| 90 | features/manager/pages/ManagerApprovalsPage.jsx:37 | PUT /admin/trainers/:id/approve | PUT /api/admin/trainers/:id/approve | none | `res.ok` | raw | OK |
| 91 | features/manager/pages/ManagerApprovalsPage.jsx:37 | PUT /admin/trainers/:id/reject | PUT /api/admin/trainers/:id/reject | No body. Backend requires `reason` (admin.controller.js:35-36) | `res.ok` only, no error shown | raw | MISMATCH: always 400 "Rejection reason is required"; the button does nothing |
| 92 | features/manager/pages/ManagerApprovalsPage.jsx:37 | PUT /admin/trainers/:id/suspend | PUT /api/admin/trainers/:id/suspend | No body. Backend requires `reason` (admin.controller.js:58-59) | `res.ok` only | raw | MISMATCH: always 400 "Suspension reason is required" |
| 93 | features/manager/pages/ManagerDashboardPage.jsx:37 | GET /managers/dashboard | GET /api/managers/dashboard, P, R(admin,manager) (manager.controller.js:84) | none | Reads `pendingReportsCount, trainerStats, inactiveUsers[].name/email, recentReports[].reason` and `recentReports[].reportedBy.name` (line 143). Backend populates `reporter` and `reportedTrainer` | raw | MISMATCH: `reportedBy` should be `reporter`, so it always shows "Reported by Client" |
| 94 | features/manager/pages/ManagerDashboardPage.jsx:59 | POST /managers/notify | POST /api/managers/notify, P, R(admin,manager) (manager.controller.js:135) | `userId, title, body`, same as backend | `res.ok` | raw | OK at HTTP level. The realtime `receive_notification` push has no client listener (see section 3) |
| 95 | features/manager/pages/ManagerReportsPage.jsx:21 | GET /reports | GET /api/reports, P, R(admin,manager) (report.controller.js:26) | none | Reads `targetUser.name/email` (lines 67-68, 159-160), `reportedBy.name/email` (lines 76-77), `description` (lines 173-177), `reason, status, createdAt`. Backend returns `reportedTrainer.userId.{name,email,status}`, `reporter.{name,email}`, `details` | raw | MISMATCH: three field names are wrong, so the subject, complainant and complaint text never display |
| 96 | features/manager/pages/ManagerReportsPage.jsx:33 | PUT /reports/:id/resolve | PUT /api/reports/:id/resolve, P, R(admin,manager) (report.controller.js:46) | none | `res.ok` | raw | OK |
| 97 | features/manager/pages/ManagerReportsPage.jsx:50 | PUT /admin/users/:id/suspend | PUT /api/admin/users/:id/suspend | none | `res.ok` | raw | OK, but `handleSuspend` is defined and never called from the JSX (dead code) |
| 98 | features/manager/pages/TrainerMonitorPage.jsx:26 | GET /managers/trainers | GET /api/managers/trainers, P, R(admin,manager) (manager.controller.js:172) | none | Reads `userId.name/email, experience, status` and `t.clients?.length` (line 74). Backend returns `activeClientsCount` | raw | MISMATCH: roster count always shows "0 Clients" |
| 99 | features/manager/pages/TrainerMonitorPage.jsx:40 | GET /managers/trainers/:id/monitor | GET /api/managers/trainers/:id/monitor, P, R(admin,manager) (manager.controller.js:207) | param | Reads `monitorData.clientCount, upcomingSessionCount, complaintsCount` (lines 167-178) and `selectedTrainer.hourlyRate` (line 154). Backend returns `trainer, auditLogs, attendanceStats, attendanceRate` | raw | MISMATCH: none of the fields read exist. In addition the controller calls `.populate('adminId', 'name')` on AuditLog (manager.controller.js:220) while the schema field is `performedBy` (audit.model.js:13); with mongoose ^9 and default `strictPopulate` this should throw and return 500. The 500 is UNVERIFIED because the app was not run |

### 1.7 Trainer pages

| # | Frontend file:line | Method + path called | Backend route matched | Fields sent vs fields backend reads | Fields read vs fields backend returns | Client | Verdict |
|---|---|---|---|---|---|---|---|
| 100 | features/trainer/pages/CertificatesPage.jsx:25 | GET /trainers/me/profile | GET /api/trainers/me/profile, P, R(T,WC) (trainer.controller.js:328) | none | Reads `certifications` (as URL strings), `profilePhoto` | apiClient | OK. This page handles certificates correctly, unlike rows 24 and 89 |
| 101 | features/trainer/pages/ClientListPage.jsx:16 | GET /trainers/clients | GET /api/trainers/clients, P, R(T,WC) (trainer.controller.js:354) | none | Reads `success, clients[].name/email/bodyMetrics.goal/bodyMetrics.weight/_id` | raw | OK |
| 102 | features/trainer/pages/ClientProgressDashboardPage.jsx:18 | GET /progress/:clientId | GET /api/progress/:clientId, P, R(T,WC,admin) (progress.controller.js:107) | param | Reads `success, history[], message` | raw | OK |
| 103 | features/trainer/pages/ClientProgressDashboardPage.jsx:26 | GET /users/:id | GET /api/users/:id, P (user.controller.js:183) | param | Reads `success, data.name` | raw | OK |
| 104 | features/trainer/pages/DietPlansPage.jsx:26 | GET /trainers/clients | GET /api/trainers/clients | none | Reads `success, clients` | apiClient | OK |
| 105 | features/trainer/pages/DietPlansPage.jsx:37 | GET /workouts/my-assigned-diet-plans | GET /api/workouts/my-assigned-diet-plans, P, R(T,WC,admin) (workout.controller.js:248) | none | Reads `success, plans[].type/title/clientId.name/_id` | apiClient | OK |
| 106 | features/trainer/pages/DietPlansPage.jsx:65 | POST /workouts/plan | POST /api/workouts/plan, P, R(T,WC,admin) (workout.controller.js:11) | Sends `title, clientId, type: 'Diet'` (line 16), `startDate, diets: [], nutritionTargets{calories,protein,carbs,fats}`. Plan enum is lowercase `workout/diet/hybrid` (plan.model.js:23); target field is `fat`, not `fats` | Reads `success, planId`, then navigates to `/trainer/plans/build/:planId` | apiClient | MISMATCH: `'Diet'` fails enum validation and returns 500, shown only in the console. Before failing, the controller has already deactivated the client's current active plan (workout.controller.js:22). `fats` is dropped. The returned `planId` is routed to a page that expects a client id (row 115) |
| 107 | features/trainer/pages/EarningsPage.jsx:47 | GET /trainers/earnings | GET /api/trainers/earnings, P, R(T,WC) (trainer.controller.js:489) | none | Reads `success, earningsData.{thisMonth,totalEarned,pendingPayout,history[].month/sessions/gross/net}, subscription.{isActive,status,expiresAt}`. All returned | raw | OK. `thisMonth` is actually the withdrawable balance and `sessions` counts payments |
| 108 | features/trainer/pages/EarningsPage.jsx:58 | GET /payment/trainer-transactions | GET /api/payment/trainer-transactions, P, R(T,WC) (payment.controller.js:357) | none | Reads array, `createdAt, amount`, plus `tx.type` (line 233) and `tx.status` (line 251). Payment has `planTier`, not `type`; status is `successful` | raw | MISMATCH (cosmetic): "Type" always shows the fallback "Subscription"; the client name (`user.name`) is returned but unused |
| 109 | features/trainer/pages/EarningsPage.jsx:98 | POST /payment/trainer-subscription/create-order | POST /api/payment/trainer-subscription/create-order, P, R(T,WC) (payment.controller.js:244) | none | Reads `message, amount, currency, orderId` | raw | OK |
| 110 | features/trainer/pages/EarningsPage.jsx:110 | GET /payment/key | GET /api/payment/key, P | none | Reads `key` | raw | OK |
| 111 | features/trainer/pages/EarningsPage.jsx:122 | POST /payment/trainer-subscription/verify | POST /api/payment/trainer-subscription/verify, P, R(T,WC) (payment.controller.js:288) | Sends the Razorpay response (`razorpay_order_id, razorpay_payment_id, razorpay_signature`) | Reads `message` | raw | OK |
| 112 | features/trainer/pages/EarningsPage.jsx:172 | POST /payouts/request | POST /api/payouts/request, P, R(T,WC) (payout.controller.js:7) | `amount, bankDetails{accountName,accountNumber,ifscCode,bankName}`, same as backend | Reads `success, message` | raw | OK. Payout history (`GET /payouts/my-payouts`) is never fetched, so the trainer cannot see request status |
| 113 | features/trainer/pages/TrainerDashboardPage.jsx:29 | GET /trainers/dashboard-stats | GET /api/trainers/dashboard-stats, P, R(T,WC) (trainer.controller.js:383) | none | Reads `stats.{activeClients,unreadMessages,upcomingSessions,upcomingSessionsList,earnings,recentMessages}`. Names all match | raw | MISMATCH: `earnings` is hard-coded `0` (trainer.controller.js:451), so "Earnings Balance" is always ₹0 even though `Trainer.earnings.balance` exists. `upcomingSessions` is read from the legacy `Session` collection, not `SlotBooking`, so it is always 0 |
| 114 | features/trainer/pages/TrainerDashboardPage.jsx:46 | GET /trainers/unread-messages | GET /api/trainers/unread-messages, P, R(T,WC) (trainer.controller.js:464) | none | Reads `success, unreadMessages[].senderId.name/_id, text, _id` | raw | OK |
| 115 | features/trainer/pages/TrainerDashboardPage.jsx:60 | PUT /chat/mark-read/:senderId | PUT /api/chat/mark-read/:senderId | param | ignored | raw | OK |
| 116 | features/trainer/pages/TrainerListingPage.jsx:54 | GET /trainers?type&tag&search&language&rating&priceSort | GET /api/trainers, public | Query names all match the backend; `rating` values like `"4.5+ Stars"` parse through `parseFloat` | Reads `profilePhoto, userId.avatar/name, role, languagesSpoken, rating, reviewCount, pricing.wellnessMonthly, pricing.personalTrainingMonthly, specialties` | raw | OK |
| 117 | features/trainer/pages/TrainerPlanBuilderPage.jsx:39 | GET /workouts/plan/:id | GET /api/workouts/plan/:clientId, P, R(T,WC,admin) (workout.controller.js:156) | Route param `id` is used as a client id. ClientListPage links with a client id (line 90, correct). WorkoutPlansPage (lines 68, 92) and DietPlansPage (line 68) link with a plan id | Reads `success, data.plan/workouts/diets` | raw | MISMATCH: opened from the plan lists, the id is a plan id, so the backend answers 403 "this client is not assigned to you" and the builder shows the default template |
| 118 | features/trainer/pages/TrainerPlanBuilderPage.jsx:192 | POST /workouts/plan | POST /api/workouts/plan | Sends `clientId: id, title: "Custom Assigned Plan"` (hard-coded), `description, type: 'hybrid', startDate, workouts, diets, nutritionTargets` | Reads `success, message` | raw | MISMATCH: with a plan id in the URL the plan is saved against a non-existent client; the backend does not check that `clientId` is one of the trainer's clients. With a client id it works, but each save creates a new plan and deactivates the previous one, and the title cannot be edited |
| 119 | features/trainer/pages/TrainerProfileEditPage.jsx:30 | GET /trainers/me/profile | GET /api/trainers/me/profile | none | Reads `bio, specialties, languagesSpoken, pricing.wellnessMonthly, pricing.personalTrainingMonthly, profilePhoto` | raw | OK |
| 120 | features/trainer/pages/TrainerProfileEditPage.jsx:78 | PUT /trainers/profile | PUT /api/trainers/profile, P, R(T,WC), multer `single('profilePhoto')` (trainer.controller.js:281) | FormData `bio, wellnessPrice, personalPrice, specialties, languagesSpoken, profilePhoto`, same as backend | `res.ok` | raw | OK |
| 121 | features/trainer/pages/TrainerPublicProfilePage.jsx:21 | GET /trainers/:id | GET /api/trainers/:id, public (trainer.controller.js:128) | param | Reads `clientsCount` (line 32) and `availability` (line 42), neither of which the backend returns, plus real fields | raw | MISMATCH (cosmetic): "12+ athletes", "98% response" and the weekly availability grid are hard-coded fallbacks shown as real data |
| 122 | features/trainer/pages/TrainerSchedulePage.jsx:74 | GET /schedule/slots/my | GET /api/schedule/slots/my, P, R(T,WC) (schedule.controller.js:128) | none; backend supports optional `date` | Reads `success, data[].startTime/endTime/status/bookedCount/capacity/_id` | raw | OK |
| 123 | features/trainer/pages/TrainerSchedulePage.jsx:90 | GET /schedule/slots/:slotId/bookings | NONE. Backend route is GET /api/schedule/bookings/slot/:slotId, P, R(T,WC) (schedule.routes.js:36) | param | Reads `success, data[]` with `b.userId.name/email` (lines 329-330). Backend populates `clientId` | raw | MISMATCH: 404, so the trainer can never see or respond to booking requests. Even with the right path, `userId` should be `clientId` |
| 124 | features/trainer/pages/TrainerSchedulePage.jsx:120 | POST /schedule/slots/generate | NONE. Backend route is POST /api/schedule/slots, P, R(T,WC) (schedule.routes.js:27) | `date, workStart, workEnd, capacity`, which matches what `createSlots` reads | Reads `success, count, message`. `createSlots` returns `data[]` and `message`, with no `count` | raw | MISMATCH: 404 "Route not found", so trainers cannot create any slots, and the whole booking flow has no supply |
| 125 | features/trainer/pages/TrainerSchedulePage.jsx:149 | PATCH /schedule/slots/:slotId/cancel | PATCH /api/schedule/slots/:slotId/cancel, P, R(T,WC) (schedule.controller.js:167) | param | Reads `success, message` | raw | OK |
| 126 | features/trainer/pages/TrainerSchedulePage.jsx:173 | PATCH /schedule/bookings/:bookingId/respond | PATCH /api/schedule/bookings/:bookingId/respond, P, R(T,WC) (schedule.controller.js:456) | `action, rejectionReason`, same as backend | Reads `success, message` | raw | OK, but unreachable in practice because row 123 never loads any bookings |
| 127 | features/trainer/pages/WorkoutPlansPage.jsx:26 | GET /trainers/clients | GET /api/trainers/clients | none | Reads `success, clients` | apiClient | OK |
| 128 | features/trainer/pages/WorkoutPlansPage.jsx:37 | GET /workouts/my-assigned-plans | GET /api/workouts/my-assigned-plans, P, R(T,WC,admin) (workout.controller.js:230) | none | Reads `success, plans[]` | apiClient | OK |
| 129 | features/trainer/pages/WorkoutPlansPage.jsx:65 | POST /workouts/plan | POST /api/workouts/plan | Sends `type: 'Workout'` (line 16), `workouts: [], nutritionTargets{…, fats}` | Reads `success, planId` | apiClient | MISMATCH: same as row 106. `'Workout'` fails the enum and returns 500 after the client's active plan has already been deactivated |

### 1.8 Shared components

| # | Frontend file:line | Method + path called | Backend route matched | Fields sent vs fields backend reads | Fields read vs fields backend returns | Client | Verdict |
|---|---|---|---|---|---|---|---|
| 130 | shared/components/NotificationDropdown.jsx:25 | GET /notifications | GET /api/notifications, P (notification.controller.js:6) | none | Reads `success, notifications[].{_id,isRead,type,message,title,createdAt}, unreadCount` | raw | OK. Fetched once on mount only; `link` is returned but unused |
| 131 | shared/components/NotificationDropdown.jsx:62 | PUT /notifications/read-all | PUT /api/notifications/read-all, P (notification.controller.js:24) | none | ignored | raw | OK |

---

## 2. Backend routes with no frontend caller

| Method + path | Middleware | Controller | Note |
|---|---|---|---|
| PUT /api/users/assign-trainer | P | user.controller.js:7 `assignTrainer` | Free-plan assignment. Checkout uses `/payment/create-order` with `plan: 'free'` instead |
| POST /api/users/weight | P | user.controller.js:160 `logWeight` | Progress page posts to `/progress` instead |
| POST /api/users/avatar | P, multer `single('avatar')` | user.controller.js:110 `uploadAvatar` | Frontend calls the non-existent `/users/profile-image` (row 63) |
| DELETE /api/admin/users/:id | P, R(admin) | admin.controller.js:297 `deleteUser` | No delete button in UserManagementPage. It also logs the audit action as `SUSPEND_USER` |
| PUT /api/notifications/:id/read | P | notification.controller.js:39 `markAsRead` | UI only uses read-all |
| POST /api/reports | P, R(user) | report.controller.js:6 `createReport` | Frontend calls the non-existent `/trainers/:id/report` (row 73) |
| POST /api/sessions/book | P, R(user) | session.controller.js:61 `bookSession` | Legacy booking. It also looks up `User.findById(trainerId)` with a Trainer id (session.controller.js:79), so its wellness-coach check never fires |
| POST /api/chat/call-log | P | chat.controller.js:177 `logCall` | The chat UI renders `call_declined` / `call_missed` messages but nothing creates them |
| POST /api/schedule/slots | P, R(T,WC) | schedule.controller.js:11 `createSlots` | Frontend calls `/schedule/slots/generate` (row 124) |
| GET /api/schedule/bookings/slot/:slotId | P, R(T,WC) | schedule.controller.js:424 `getSlotBookings` | Frontend calls `/schedule/slots/:id/bookings` (row 123) |
| GET /api/payouts/my-payouts | P, R(T,WC) | payout.controller.js:99 `getTrainerPayouts` | EarningsPage never lists payout requests |
| POST /api/payment/webhook | `express.raw` | payment.controller.js:392 | Called by Razorpay, not the frontend (expected) |
| GET /api/health, GET / | none | server.js:105, 109 | Ops endpoints (expected) |

Dead controller export: `getPendingPayouts` (admin.controller.js:231) is not mounted on any route.

Backend-only observations found while reading (no frontend call involved):

- `GET /api/sessions/my-sessions` allows `trainer` but queries `{ trainerId: req.user._id }` (session.controller.js:121) while `Session.trainerId` references the Trainer document, so it can never match for trainers. `wellness_coach` is not allowed at all.
- `GET /api/progress/:clientId` has a branch for `manager` in the controller (progress.controller.js:113) but the route's `restrictTo` excludes managers (progress.routes.js:33).
- `getMyBookings` and `getSlotBookings` populate `profilePicture` on User (schedule.controller.js:336, 442); the User field is `avatar`.

---

## 3. Socket events

Server handlers are in `backend/server.js:184-345`. The client socket is created in `frontend/src/shared/context/SocketContext.jsx:72`.

### Client to server

| Event | Emitted by (file:line) | Handled by (file:line) | Status |
|---|---|---|---|
| `setup_user` | SocketContext.jsx:78 (payload `user._id`) | server.js:218 (ignores payload, uses JWT identity) | OK |
| `join_chat` | ChatWindowPage.jsx:57 (`roomId` = sorted ids joined by `_`) | server.js:185 (requires the string to contain the caller's id) | OK |
| `send_message` | ChatWindowPage.jsx:109 (`{...message, chatId, senderName}`) | server.js:196 (reads `chatId`, `receiverId`, `_id`) | Payload mismatch: `receiverId` is never sent, so the server never emits `message_delivered` and the "delivered" tick can never appear |
| `mark_messages_read` | ChatWindowPage.jsx:43, 62 (`{senderId, chatId}`) | server.js:211 | OK |
| `initiate_call` | never emitted | server.js:227 | Never emitted: no UI starts a 1-to-1 call, so `incoming_call` never fires |
| `accept_call` | GlobalCallListener.jsx:44 (`{callerId}`) | server.js:231 | Unreachable, because it depends on `incoming_call` |
| `reject_call` | GlobalCallListener.jsx:52 (`{callerId}`) | server.js:235 | Unreachable, same reason |
| `end_call` | VideoCallModal.jsx:75 (`{targetId}`) | server.js:239 | Payload OK; unreachable in practice |
| `webrtc_offer` | VideoCallModal.jsx:122 (`{receiverId, offer}`) | server.js:243 | Payload OK. Only sent when `isCaller` is true, and no code path ever sets that |
| `webrtc_answer` | VideoCallModal.jsx:148 (`{callerId, answer}`) | server.js:247 | Payload OK; unreachable in practice |
| `webrtc_ice_candidate` | VideoCallModal.jsx:106 (`{targetId, candidate}`) | server.js:251 | Payload OK; unreachable in practice |
| `join_video_room` | GroupSessionPage.jsx:183 (`{roomId, userId, userName}`) | server.js:256 | OK. The server trusts the client-supplied `userId` and does not re-check slot access on the socket |
| `request_peers` | GroupSessionPage.jsx:296 (`{roomId, userId}`) | server.js:280 | OK |
| `room_offer` | GroupSessionPage.jsx:215 (`{targetUserId, offer, fromUserId, roomId}`) | server.js:293 | OK |
| `room_answer` | GroupSessionPage.jsx:255 (`{targetUserId, answer, fromUserId, roomId}`) | server.js:300 | OK |
| `room_ice` | GroupSessionPage.jsx:123 (`{targetUserId, candidate, fromUserId, roomId}`) | server.js:307 | OK |
| `leave_video_room` | GroupSessionPage.jsx:302, 340 (`{roomId, userId}`) | server.js:314 | OK |

### Server to client

| Event | Emitted by (file:line) | Handled by (file:line) | Status |
|---|---|---|---|
| `receive_message` | server.js:204 | SocketContext.jsx:85 (browser notification), ChatWindowPage.jsx:75 | OK |
| `message_delivered` | server.js:207 | ChatWindowPage.jsx:76 | Never emitted in practice (the `send_message` payload has no `receiverId`) |
| `messages_read_by_receiver` | server.js:212 | ChatWindowPage.jsx:77 | OK |
| `error_message` | server.js:188, 200, 221 | none | Never handled: join failures and the rate-limit notice are invisible to the user |
| `incoming_call` | server.js:228 | GlobalCallListener.jsx:31 | Never emitted in practice (no `initiate_call`) |
| `call_accepted` | server.js:232 | none | Never handled |
| `call_rejected` | server.js:236 | GlobalCallListener.jsx:33 | Unreachable |
| `call_ended` | server.js:240 | GlobalCallListener.jsx:32, VideoCallModal.jsx:174 | Unreachable |
| `webrtc_offer` / `webrtc_answer` / `webrtc_ice_candidate` | server.js:244, 248, 252 | VideoCallModal.jsx:171-173 | Payload OK; unreachable |
| `existing_peers` | server.js:271, 290 | GroupSessionPage.jsx:190 | OK |
| `peer_joined` | server.js:275 | GroupSessionPage.jsx:228 | OK |
| `room_offer` / `room_answer` / `room_ice` | server.js:296, 303, 310 | GroupSessionPage.jsx:246, 267, 276 | OK |
| `peer_left` | server.js:321, 337 | GroupSessionPage.jsx:288 | OK |
| `booking_rejected` | schedule.controller.js:497 | SocketContext.jsx:102 | OK. Only shows a browser notification when the tab is unfocused; no in-app update |
| `booking_accepted` | schedule.controller.js:509 | SocketContext.jsx:112 | OK, same caveat |
| `receive_notification` | manager.controller.js:160 | none | Never handled: manager nudges only appear after a full page reload refetches `/notifications` |

---

## 4. Mismatch summary

Grouped by page, most user-breaking first.

### Blocks a whole flow

1. **Trainer registration** (TrainerRegisterPage.jsx:115, 154; auth.controller.js:29): register ignores `role`, the account is a `user`, and `POST /trainers/complete-registration` returns 403. No trainer can onboard through the UI.
2. **Trainer schedule** (TrainerSchedulePage.jsx:120, 90): `POST /schedule/slots/generate` and `GET /schedule/slots/:id/bookings` do not exist (real routes: `POST /schedule/slots`, `GET /schedule/bookings/slot/:slotId`). No slots can be created and no bookings can be viewed, which also leaves the client schedule and group video pages without data. Booking rows also read `b.userId` instead of `b.clientId` (lines 329-330).
3. **Trainer plans** (WorkoutPlansPage.jsx:16, 65; DietPlansPage.jsx:16, 65; plan.model.js:23): `type: 'Workout'` / `'Diet'` fails the lowercase enum and returns 500, after `createPlan` has already deactivated the client's active plan (workout.controller.js:22). `fats` should be `fat`.
4. **Plan builder id confusion** (TrainerPlanBuilderPage.jsx:8, 39, 182; WorkoutPlansPage.jsx:68, 92; DietPlansPage.jsx:68): the same `:id` param is a client id from the client list and a plan id from the plan lists. With a plan id the load returns 403 and a save writes a plan for a non-existent client.
5. **Client profile** (ClientProfilePage.jsx:45-50, 118-130): reads `data.profile.*` although the backend returns a flat user, so the page throws on load. Avatar upload posts to `/users/profile-image` with field `profileImage` (real: `/users/avatar`, field `avatar`, response `user.avatar`). `bio` is not a backend field. Saving metrics wipes `goalWeight` and `calorieTarget` (line 101; user.controller.js:139-149).
6. **Checkout** (CheckoutPage.jsx:26, 100; PricingSection.jsx:280): `trainerId` and `plan` arrive in the query string but the page reads `location.state`, so it always sells `wellness` with the first coach. Plan id `pt` is not the backend's `personal_training`. It reads `pricing.personalMonthly` instead of `pricing.personalTrainingMonthly`. The verify and free-plan responses return the full user document including the password hash, which is saved to localStorage (payment.controller.js:49-68, 136, 158).
7. **Report trainer** (MyCoachPage.jsx:116): posts to `/trainers/:id/report`, which does not exist. The real route is `POST /reports` with `reportedTrainer` in the body.
8. **Change password** (ClientSettingsPage.jsx:36-42): sends `currentPassword, newPassword` to the token-based `/auth/reset-password`, so it always returns 400. No change-password endpoint exists.

### Feature visibly wrong or silently failing

9. **Admin payouts** (PayoutManagementPage.jsx:211, 75-76, 92, 192): approve sends `'paid'` but the backend accepts only `'processed'`, giving a silent 400. Reads `trainerId` where the backend returns `trainer`. `paymentMethod` does not exist.
10. **Manager approvals** (ManagerApprovalsPage.jsx:37-39): reject and suspend send no `reason`, so both always return 400 with no feedback. The admin page (TrainerApprovalsPage.jsx:65) sends it correctly.
11. **Manager reports** (ManagerReportsPage.jsx:67-68, 76-77, 173-177): `targetUser`, `reportedBy`, `description` should be `reportedTrainer.userId`, `reporter`, `details`. `handleSuspend` (line 48) is never called.
12. **Manager dashboard** (ManagerDashboardPage.jsx:143): `reportedBy` should be `reporter`.
13. **Trainer monitor** (TrainerMonitorPage.jsx:74, 154, 167-178; manager.controller.js:220): reads `clients`, `clientCount`, `upcomingSessionCount`, `complaintsCount`, `hourlyRate`, none of which are returned. `getTrainerMonitorDetails` populates `adminId`, which is not in the AuditLog schema (`performedBy`), so a 500 is expected (UNVERIFIED at runtime).
14. **Certificate viewers** (TrainerApprovalsPage.jsx:312-317; ManagerApprovalsPage.jsx:201-205): treat `certifications` as objects with `name` and `fileUrl`; the backend stores URL strings, so reviewers cannot open any document. CertificatesPage.jsx:27 handles them correctly.
15. **Manager edit** (ManagerManagementPage.jsx:76-79, 97, 280): `name` is ignored on update, `status` is ignored on create, and `inactive` is not in the enum `active/suspended`, so it returns 500.
16. **My Coach** (MyCoachPage.jsx:96, 100): uses legacy `/sessions/slots` and `/sessions/my-sessions`. Nothing writes Session documents, so the session stats are always empty; real data is in `/schedule/bookings/my`.
17. **Chat call buttons** (ChatWindowPage.jsx:15-21, 189-194, 196): the Voice Call button has no `onClick`. Video Call navigates to `/dashboard/video/:otherUserId`, where GroupSessionPage treats the user id as a slot id and gets 403. `initiate_call` is never emitted and `/chat/call-log` is never called, so the 1-to-1 call flow in GlobalCallListener and VideoCallModal is unreachable.
18. **Transform preview** (TransformPreviewPage.jsx:220, 526-578; transformation.controller.js:10, 45-63): `timeline` and three of four required photos are ignored. `projectedMuscleMass`, `fatLoss`, `workoutsPerWeek`, `weeklyCalories`, `weeklyProtein`, `milestones`, `motivationNote` are never produced. The public route calls a protected API.
19. **Trainer dashboard** (TrainerDashboardPage.jsx:71; trainer.controller.js:421-451): `earnings` is hard-coded 0 and upcoming sessions come from the legacy `Session` collection.
20. **My Plans custom day** (MyPlansPage.jsx:172-195; workout.controller.js:196-205): for a client with no active plan the backend returns 500 (missing `trainerId`, invalid `type: 'custom'`) and the UI shows a local-only day that disappears on reload.
21. **Food AI** (FoodAIPage.jsx:126, 152; foodai.controller.js:436-468): each scanned meal is added to the nutrition log twice. The base64 image is stored as `imageUrl`.
22. **Chat delivery ticks** (ChatWindowPage.jsx:109; server.js:206): `receiverId` is missing from `send_message`, so `message_delivered` never fires.
23. **Manager nudges** (manager.controller.js:160): `receive_notification` has no client listener.

### Cosmetic or data gaps

24. AdminDashboardPage.jsx:218 reads `email` on recent registrations; not selected (admin.controller.js:157).
25. EarningsPage.jsx:233, 251 reads `tx.type`; the field is `planTier`.
26. TrainerPublicProfilePage.jsx:32, 42 reads `clientsCount` and `availability`; neither exists, so fabricated defaults are shown.
27. UserManagementPage.jsx:163 "Desk Managers" filter can never match (separate collection).
28. HevyWorkoutSection.jsx:306 hard-codes `durationMinutes: 1`.

---

## 5. Requested checks

| Check | Result | Evidence |
|---|---|---|
| Trainer schedule calls `POST /schedule/slots/generate` | CONFIRMED, route does not exist | TrainerSchedulePage.jsx:120; schedule.routes.js:27 |
| Trainer schedule calls `GET /schedule/slots/:id/bookings` | CONFIRMED, route does not exist | TrainerSchedulePage.jsx:90; schedule.routes.js:36 |
| Trainer plans send type `"Workout"` / `"Diet"` | CONFIRMED, invalid enum | WorkoutPlansPage.jsx:16, 49, 60; DietPlansPage.jsx:16, 49, 60; plan.model.js:23 |
| Plan-builder id confusion | CONFIRMED | TrainerPlanBuilderPage.jsx:8, 39, 182; ClientListPage.jsx:90; WorkoutPlansPage.jsx:68, 92; DietPlansPage.jsx:68; workout.controller.js:158-168 |
| Client profile reads `data.profile.*` | CONFIRMED, backend returns a flat user | ClientProfilePage.jsx:45-49; user.controller.js:83 |
| Avatar upload path and field | CONFIRMED wrong on path, field name and response field | ClientProfilePage.jsx:118, 122, 130; user.routes.js:15; user.controller.js:126 |
| My Coach page uses `/api/sessions` | CONFIRMED (legacy system, never written to) | MyCoachPage.jsx:96, 100; session.routes.js:12-18 |
| "Report trainer" path | CONFIRMED wrong | MyCoachPage.jsx:116; report.routes.js:8; report.controller.js:8 |
| Checkout reading `trainerId` / `plan` | CONFIRMED: sent as query string, read from `location.state` | PricingSection.jsx:280; CheckoutPage.jsx:26, 106 |
| Checkout `pricing.personalMonthly` | CONFIRMED wrong field | CheckoutPage.jsx:100; trainer.model.js:33; payment.controller.js:33 |
| Chat call buttons | CONFIRMED broken: voice has no handler, video goes to the slot-gated page with a user id | ChatWindowPage.jsx:15-21, 189-200; App.jsx:162, 183; GroupSessionPage.jsx:58 |
| Transform preview fields | CONFIRMED: seven fields read are never produced; `timeline` ignored | TransformPreviewPage.jsx:220, 526-578; transformation.controller.js:10, 38-64 |
| Admin payouts status `"paid"` | CONFIRMED rejected by backend | PayoutManagementPage.jsx:211; payout.controller.js:135 |
| Admin payouts `trainerId` vs `trainer` | CONFIRMED | PayoutManagementPage.jsx:75-76, 192; payout.model.js:4; payout.controller.js:116-119 |
| Certificate viewers | CONFIRMED broken on admin and manager pages; trainer's own page is fine | TrainerApprovalsPage.jsx:309-317; ManagerApprovalsPage.jsx:198-205; trainer.model.js:11; CertificatesPage.jsx:27 |
| Manager edit status `"inactive"` | CONFIRMED invalid enum, returns 500; `name` ignored | ManagerManagementPage.jsx:76-79, 280; manager.model.js:25; manager.controller.js:54-63 |
| Manager dashboard / report field names | CONFIRMED: frontend uses `reportedBy / targetUser / description`, backend uses `reporter / reportedTrainer / details` | ManagerDashboardPage.jsx:143; ManagerReportsPage.jsx:67-77, 159-177; report.model.js:4-28; manager.controller.js:99-103 |
| Reject / suspend reason | CONFIRMED missing on the manager page, present on the admin page | ManagerApprovalsPage.jsx:37-39; TrainerApprovalsPage.jsx:65; admin.controller.js:35-36, 58-59 |
| `getTrainerMonitorDetails` populate | CONFIRMED populates a non-existent path `adminId`; the resulting 500 is UNVERIFIED at runtime | manager.controller.js:220; audit.model.js:13-17; backend/package.json:27 (mongoose ^9.7.1) |
| Trainer dashboard earnings | CONFIRMED hard-coded 0 | trainer.controller.js:451; TrainerDashboardPage.jsx:71 |
| `VITE_GOOGLE_CLIENT_ID` vs `.env.example` | CONFIRMED mismatch: the frontend example defines `GOOGLE_CLIENT_ID` without the `VITE_` prefix, so Vite does not expose it and the app falls back to `'dummy-google-client-id'`. Whether the real `frontend/.env` has the right key is UNVERIFIED (not read, by instruction) | frontend/.env.example:2; frontend/src/main.jsx:9; backend/.env.example (`GOOGLE_CLIENT_ID`, read by auth.controller.js:323) |
