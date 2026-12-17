# FitForge — Phase 0: Complete Repository & Architecture Inventory

Generated: 2026-12-01  
Audit Scope: Full repository (`frontend/` + `backend/`), read-only Phase 0 inventory.  
Total Source Files Inventoried: **104** in `frontend/src` + **81** in `backend/` (excluding `node_modules/` and `uploads/`).

---

## 1. Install, Lint & Build Results

| App | Command | Status | Exit Code | Details / Recorded Errors & Warnings |
| :--- | :--- | :--- | :---: | :--- |
| **Frontend** | `cd frontend && npm install --dry-run` | **FAIL (Drift)** | 0 | `package-lock.json` is out of sync with `package.json`. Dry-run reports `added 30 packages, removed 83 packages` (e.g., `three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`, `lottie-react`, `axios` are still locked/installed in `node_modules` despite removal from `package.json`). Actual install not written to preserve clean working tree per Rule 1. |
| **Frontend** | `npm --prefix frontend run lint` (`eslint .`) | **PASS (with warnings)** | 0 | **0 errors**, **319 warnings**: `269 × no-unused-vars`, `24 × react-hooks/set-state-in-effect`, `12 × react-hooks/immutability`, `8 × react-hooks/exhaustive-deps`, `5 × react-refresh/only-export-components`, `1 × no-constant-binary-expression`. Top files: `TrainerSchedulePage.jsx` (18), `SchedulePage.jsx` (16), `MyPlansPage.jsx` (13), `TrainerApprovalsPage.jsx` (13), `ManagerManagementPage.jsx` (12), `TrainerMonitorPage.jsx` (12). |
| **Frontend** | `npm --prefix frontend run build` (`vite build`) | **PASS** | 0 | Built in **8.91s** (`2344 modules transformed`). Notice: `Browserslist: browsers data (caniuse-lite) is 6 months old`. Largest chunks: `index-pnvPcjWp.js` (`470.27 kB`, gzip `146.15 kB`), `index-BH4GO8lR.css` (`99.45 kB`, gzip `16.78 kB`), `ProgressTrackerPage-Dmu8sLHQ.js` (`98.45 kB`, gzip `23.51 kB`), `schemas-CpiGm5g3.js` (`78.88 kB`, gzip `22.80 kB`). |
| **Backend** | `cd backend && npm install --dry-run` | **PASS** | 0 | Dry-run reports `add fsevents 2.3.3` (optional macOS pkg). Existing `node_modules` matches `package.json`. |
| **Backend** | Lint (`package.json` script) | **BLOCKED / N/A** | — | No `lint` script or ESLint configuration exists in `backend/package.json`. |
| **Backend** | Build / Syntax check (`node --check`) | **PASS** | 0 | No `build` script in `backend/package.json` (plain ESM Node.js). Ran `node --check` across all **75 `.js` files** in `backend/`: **0 syntax errors**. |

---

## 2. Frontend Inventory (`frontend/src` — 104 Files)

### 2.1 Frontend Routes (`frontend/src/App.jsx`) — 56 Route Entries

#### A. Self-Contained Auth Routes (No Layout Wrapper)
| Path | Page Component | Lazy File |
| :--- | :--- | :--- |
| `/auth/login` | `LoginPage` | `frontend/src/features/auth/pages/LoginPage.jsx` |
| `/auth/register` | `RegisterPage` | `frontend/src/features/auth/pages/RegisterPage.jsx` |
| `/auth/trainer-login` | `TrainerLoginPage` | `frontend/src/features/auth/pages/TrainerLoginPage.jsx` |
| `/auth/trainer-register` | `TrainerRegisterPage` | `frontend/src/features/auth/pages/TrainerRegisterPage.jsx` |
| `/auth/trainer-resubmit` | `TrainerResubmitPage` | `frontend/src/features/auth/pages/TrainerResubmitPage.jsx` |
| `/auth/admin/login` | `AdminLoginPage` | `frontend/src/features/auth/pages/AdminLoginPage.jsx` |
| `/manager/login` | `ManagerLoginPage` | `frontend/src/features/manager/pages/ManagerLoginPage.jsx` |

#### B. Public Routes (`MainLayout`: Navbar + Footer)
| Path | Page Component | Lazy File |
| :--- | :--- | :--- |
| `/` | `LandingPage` | `frontend/src/features/client/pages/LandingPage.jsx` |
| `/free-diet-plan` | `FreeDietPlanPage` | `frontend/src/features/client/pages/FreeDietPlanPage.jsx` |
| `/transform-preview` | `TransformPreviewPage` | `frontend/src/features/client/pages/TransformPreviewPage.jsx` |
| `/trainers` | `TrainerListingPage` | `frontend/src/features/trainer/pages/TrainerListingPage.jsx` |
| `/trainers/:id` | `TrainerPublicProfilePage` | `frontend/src/features/trainer/pages/TrainerPublicProfilePage.jsx` |
| `/plans` | `SubscriptionPlansPage` | `frontend/src/features/client/pages/SubscriptionPlansPage.jsx` |

#### C. Auth Routes (`AuthLayout`: Centered Card)
| Path | Page Component | Lazy File |
| :--- | :--- | :--- |
| `/auth/forgot-password` | `ForgotPasswordPage` | `frontend/src/features/auth/pages/ForgotPasswordPage.jsx` |
| `/auth/reset-password` | `ResetPasswordPage` | `frontend/src/features/auth/pages/ResetPasswordPage.jsx` |
| `/auth/verify-email` | `EmailVerifyPage` | `frontend/src/features/auth/pages/EmailVerifyPage.jsx` |

#### D. Client Protected Routes (`ProtectedRoute allowedRoles={['user']}`, `ClientAppLayout`)
| Path | Page Component | Lazy File |
| :--- | :--- | :--- |
| `/dashboard` | `ClientDashboardPage` | `frontend/src/features/client/pages/ClientDashboardPage.jsx` |
| `/dashboard/plans` | `MyPlansPage` | `frontend/src/features/client/pages/MyPlansPage.jsx` |
| `/dashboard/progress` | `ProgressTrackerPage` | `frontend/src/features/client/pages/ProgressTrackerPage.jsx` |
| `/dashboard/nutrition` | `NutritionTrackerPage` | `frontend/src/features/client/pages/NutritionTrackerPage.jsx` |
| `/dashboard/food-ai` | `FoodAIPage` | `frontend/src/features/client/pages/FoodAIPage.jsx` |
| `/dashboard/chat` | `ChatListPage` | `frontend/src/features/client/pages/ChatListPage.jsx` |
| `/dashboard/chat/:id` | `ChatWindowPage` | `frontend/src/features/client/pages/ChatWindowPage.jsx` |
| `/dashboard/ai` | `AIAssistantPage` | `frontend/src/features/client/pages/AIAssistantPage.jsx` |
| `/dashboard/coach` | `MyCoachPage` | `frontend/src/features/client/pages/MyCoachPage.jsx` |
| `/dashboard/video/:sessionId` | `GroupSessionPage` | `frontend/src/features/client/pages/GroupSessionPage.jsx` |
| `/dashboard/schedule` | `SchedulePage` | `frontend/src/features/client/pages/SchedulePage.jsx` |
| `/dashboard/subscription` | `CheckoutPage` | `frontend/src/features/client/pages/CheckoutPage.jsx` |
| `/dashboard/settings` | `ClientSettingsPage` | `frontend/src/features/client/pages/ClientSettingsPage.jsx` |
| `/dashboard/profile` | `ClientProfilePage` | `frontend/src/features/client/pages/ClientProfilePage.jsx` |

#### E. Trainer Protected Routes (`ProtectedRoute allowedRoles={['trainer', 'wellness_coach']}`, `DashboardLayout`)
| Path | Page Component | Lazy File |
| :--- | :--- | :--- |
| `/trainer/dashboard` | `TrainerDashboardPage` | `frontend/src/features/trainer/pages/TrainerDashboardPage.jsx` |
| `/trainer/clients` | `ClientListPage` | `frontend/src/features/trainer/pages/ClientListPage.jsx` |
| `/trainer/analytics/:clientId` | `ClientProgressDashboardPage` | `frontend/src/features/trainer/pages/ClientProgressDashboardPage.jsx` |
| `/trainer/workout-plans` | `WorkoutPlansPage` | `frontend/src/features/trainer/pages/WorkoutPlansPage.jsx` |
| `/trainer/diet-plans` | `DietPlansPage` | `frontend/src/features/trainer/pages/DietPlansPage.jsx` |
| `/trainer/plans/build/:id` | `TrainerPlanBuilderPage` | `frontend/src/features/trainer/pages/TrainerPlanBuilderPage.jsx` |
| `/trainer/schedule` | `TrainerSchedulePage` | `frontend/src/features/trainer/pages/TrainerSchedulePage.jsx` |
| `/trainer/earnings` | `EarningsPage` | `frontend/src/features/trainer/pages/EarningsPage.jsx` |
| `/trainer/chat` | `ChatListPage` | `frontend/src/features/client/pages/ChatListPage.jsx` |
| `/trainer/chat/:id` | `ChatWindowPage` | `frontend/src/features/client/pages/ChatWindowPage.jsx` |
| `/trainer/video/:sessionId` | `GroupSessionPage` | `frontend/src/features/client/pages/GroupSessionPage.jsx` |
| `/trainer/profile` | `TrainerProfileEditPage` | `frontend/src/features/trainer/pages/TrainerProfileEditPage.jsx` |
| `/trainer/certificates` | `CertificatesPage` | `frontend/src/features/trainer/pages/CertificatesPage.jsx` |

#### F. Admin Protected Routes (`ProtectedRoute allowedRoles={['admin']}`, `DashboardLayout`)
| Path | Page Component | Lazy File |
| :--- | :--- | :--- |
| `/admin` | `AdminDashboardPage` | `frontend/src/features/admin/pages/AdminDashboardPage.jsx` |
| `/admin/approvals` | `TrainerApprovalsPage` | `frontend/src/features/admin/pages/TrainerApprovalsPage.jsx` |
| `/admin/users` | `UserManagementPage` | `frontend/src/features/admin/pages/UserManagementPage.jsx` |
| `/admin/managers` | `ManagerManagementPage` | `frontend/src/features/admin/pages/ManagerManagementPage.jsx` |
| `/admin/payouts` | `PayoutManagementPage` | `frontend/src/features/admin/pages/PayoutManagementPage.jsx` |
| `/admin/revenue` | `RevenueReportsPage` | `frontend/src/features/admin/pages/RevenueReportsPage.jsx` |
| `/admin/subscriptions` | `SubscriptionManagementPage` | `frontend/src/features/admin/pages/SubscriptionManagementPage.jsx` |
| `/admin/audit-logs` | `AuditLogsPage` | `frontend/src/features/admin/pages/AuditLogsPage.jsx` |

#### G. Manager Protected Routes (`ProtectedRoute allowedRoles={['manager']}`, `DashboardLayout`)
| Path | Page Component | Lazy File |
| :--- | :--- | :--- |
| `/manager/dashboard` | `ManagerDashboardPage` | `frontend/src/features/manager/pages/ManagerDashboardPage.jsx` |
| `/manager/approvals` | `ManagerApprovalsPage` | `frontend/src/features/manager/pages/ManagerApprovalsPage.jsx` |
| `/manager/reports` | `ManagerReportsPage` | `frontend/src/features/manager/pages/ManagerReportsPage.jsx` |
| `/manager/users` | `UserManagementPage` | `frontend/src/features/admin/pages/UserManagementPage.jsx` |
| `/manager/monitor` | `TrainerMonitorPage` | `frontend/src/features/manager/pages/TrainerMonitorPage.jsx` |

#### H. Fallback Route
| Path | Component | Defined In |
| :--- | :--- | :--- |
| `*` | `NotFoundPage` (inline in `App.jsx`; references `/images/hero/hero-runner.png` — check existence in Phase 5) | `frontend/src/App.jsx:91` |

---

### 2.2 Contexts, Services, Utilities, Layouts & Components

- **Contexts (`frontend/src/shared/context/`):**
  1. `AuthContext.jsx` (`AuthProvider`, `useAuth`)
  2. `SocketContext.jsx` (`SocketProvider`, `useSocket`)
  3. `ThemeContext.jsx` (`ThemeProvider`, `useTheme`)
  4. `ToastContext.jsx` (`ToastProvider`, `useToast`, `useConfirm`, `globalToast`)
- **Services (`frontend/src/features/client/services/`):**
  1. `nutrition.service.js` (`getDailyLog`, `addMealItem`, `updateWaterIntake`, `updateWaterGoal`)
- **Utilities (`frontend/src/shared/utils/` & `workout-tracker/`):**
  1. `frontend/src/shared/utils/api.js` (`API` default export, `apiClient`)
  2. `frontend/src/shared/utils/nutritionCalculator.js`
  3. `frontend/src/features/client/components/workout-tracker/workoutUtils.js` (`getPreviousPerformance`, `generateInitialSets`)
- **Layouts (`frontend/src/shared/layouts/`):**
  1. `AuthLayout.jsx`
  2. `ClientAppLayout.jsx`
  3. `DashboardLayout.jsx`
  4. `MainLayout.jsx`
- **Feature Components & Sections:**
  1. `frontend/src/features/client/components/BeforeAfterSlider.jsx`
  2. `frontend/src/features/client/components/workout-tracker/CustomExerciseModal.jsx`
  3. `frontend/src/features/client/components/workout-tracker/ExerciseHistoryModal.jsx`
  4. `frontend/src/features/client/components/workout-tracker/ExerciseSelectorModal.jsx`
  5. `frontend/src/features/client/components/workout-tracker/HevyWorkoutSection.jsx`
  6. `frontend/src/features/client/components/workout-tracker/PastWorkoutsFeed.jsx`
  7. `frontend/src/features/client/components/workout-tracker/RestTimerPill.jsx`
  8. `frontend/src/features/client/sections/PricingSection.jsx`
- **Shared Components (`frontend/src/shared/components/` — 21 files):**
  1. `AdaptiveText.jsx` (suspect dead/unused)
  2. `Avatar.jsx`
  3. `Badge.jsx` (`StatusPill` etc.)
  4. `Button.jsx`
  5. `Card.jsx`
  6. `EditorialPrimitives.jsx`
  7. `EmptyState.jsx`
  8. `ErrorBoundary.jsx`
  9. `Footer.jsx`
  10. `GlobalCallListener.jsx`
  11. `GlobalLoader.jsx`
  12. `Input.jsx` (`Input`, `PasswordInput`, `OtpInput`, `FileDrop`, etc.)
  13. `Modal.jsx`
  14. `Navbar.jsx`
  15. `NotificationDropdown.jsx`
  16. `ProtectedRoute.jsx`
  17. `RecruiterGuideModal.jsx` (cleared stub returning `null`)
  18. `ScrollReveal.jsx`
  19. `Skeleton.jsx`
  20. `Table.jsx`
  21. `Toast.jsx`
  22. `VideoCallModal.jsx` *(Wait: 22 files! Let's ensure all 22 are listed cleanly)*
- **Entry & Styles & Assets (`frontend/src/`):**
  - `App.jsx`, `main.jsx`, `index.css`, `styles/tokens.css`, plus 6 static asset files in `frontend/src/assets/`.

---

## 3. Backend Inventory (`backend/` — 81 Source Files)

### 3.1 System & Health Endpoints (`backend/server.js`)
| Method | Full Path | Middlewares | Handler | Models |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/` | None | Inline (`server.js:105`) | — |
| `GET` | `/api/health` | None | Inline (`server.js:109`) | `mongoose.connection.readyState` |

### 3.2 Module API Routes (18 Modules)

#### 1. Auth (`/api/auth` — `backend/modules/auth/auth.routes.js`)
| Method | Path | Middlewares | Controller | Models |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | `authLimiter`, `validateRequest(registerSchema)` | `register` | `User` |
| `POST` | `/api/auth/verify-otp` | `authLimiter` | `verifyOTP` | `User` |
| `POST` | `/api/auth/login` | `authLimiter`, `validateRequest(loginSchema)` | `login` | `User` *(+ Manager? To audit)* |
| `POST` | `/api/auth/google` | `authLimiter` | `googleLogin` | `User` |
| `POST` | `/api/auth/logout` | None | `logout` | — |
| `GET` | `/api/auth/me` | `protect` | `getMe` | `User` / `Manager` (via `protect`) |
| `POST` | `/api/auth/forgot-password` | `passwordLimiter` | `forgotPassword` | `User` |
| `POST` | `/api/auth/reset-password` | `passwordLimiter` | `resetPassword` | `User` |

#### 2. Users (`/api/users` — `backend/modules/users/user.routes.js`)
| Method | Path | Middlewares | Controller | Models |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/users/profile` | `protect` | `getProfile` | `User` |
| `PUT` | `/api/users/profile` | `protect` | `updateProfile` | `User` |
| `PUT` | `/api/users/body-metrics` | `protect` | `updateBodyMetrics` | `User` |
| `PUT` | `/api/users/assign-trainer` | `protect` | `assignTrainer` | `User`, `Trainer`, `Conversation` |
| `POST` | `/api/users/weight` | `protect` | `logWeight` | `User` |
| `POST` | `/api/users/avatar` | `protect`, `upload.single('avatar')` | `uploadAvatar` | `User` |
| `GET` | `/api/users/:id` | `protect` | `getUserById` | `User` |

#### 3. Trainers (`/api/trainers` — `backend/modules/trainers/trainer.routes.js`)
| Method | Path | Middlewares | Controller | Models |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/trainers/` | None | `getTrainers` | `Trainer` |
| `GET` | `/api/trainers/me/profile` | `protect`, `restrictTo('trainer', 'wellness_coach')` | `getMyTrainerProfile` | `Trainer` |
| `GET` | `/api/trainers/clients` | `protect`, `restrictTo('trainer', 'wellness_coach')` | `getMyClients` | `Trainer`, `User` |
| `GET` | `/api/trainers/dashboard-stats` | `protect`, `restrictTo('trainer', 'wellness_coach')` | `getTrainerDashboardStats` | `Trainer`, `User`, `Session`, `Message` |
| `GET` | `/api/trainers/unread-messages` | `protect`, `restrictTo('trainer', 'wellness_coach')` | `getUnreadMessages` | `Conversation`, `Message` |
| `GET` | `/api/trainers/earnings` | `protect`, `restrictTo('trainer', 'wellness_coach')` | `getTrainerEarnings` | `Trainer`, `Payment` |
| `GET` | `/api/trainers/:id` | None | `getTrainerById` | `Trainer` |
| `POST` | `/api/trainers/complete-registration` | `trainerLimiter`, `protect`, `restrictTo('trainer', 'wellness_coach')`, `upload.fields([profilePhoto, certifications])` | `completeTrainerRegistration` | `Trainer`, `User` |
| `PUT` | `/api/trainers/resubmit` | `trainerLimiter`, `protect`, `restrictTo('trainer', 'wellness_coach')`, `upload.fields([profilePhoto, certifications])` | `resubmitTrainerRegistration` | `Trainer` |
| `PUT` | `/api/trainers/profile` | `protect`, `restrictTo('trainer', 'wellness_coach')`, `upload.single('profilePhoto')` | `updateTrainerProfile` | `Trainer` |
| `POST` | `/api/trainers/:id/review` | `protect`, `restrictTo('user')` | `addReview` | `Trainer` |

#### 4. Admin (`/api/admin` — `backend/modules/admin/admin.routes.js`)
| Method | Path | Middlewares | Controller | Models |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/trainers` | `protect`, `restrictTo('admin', 'manager')` | `getAllTrainers` | `Trainer`, `User` |
| `PUT` | `/api/admin/trainers/:id/approve` | `protect`, `restrictTo('admin', 'manager')` | `approveTrainer` | `Trainer`, `AuditLog` |
| `PUT` | `/api/admin/trainers/:id/reject` | `protect`, `restrictTo('admin', 'manager')` | `rejectTrainer` | `Trainer`, `AuditLog` |
| `PUT` | `/api/admin/trainers/:id/suspend` | `protect`, `restrictTo('admin', 'manager')` | `suspendTrainer` | `Trainer`, `AuditLog` |
| `GET` | `/api/admin/dashboard` | `protect`, `restrictTo('admin')` | `getAdminDashboardStats` | `User`, `Trainer`, `Payment` |
| `GET` | `/api/admin/users` | `protect`, `restrictTo('admin', 'manager')` | `getAllUsers` | `User` |
| `PUT` | `/api/admin/users/:id/suspend` | `protect`, `restrictTo('admin', 'manager')` | `suspendUser` | `User`, `AuditLog` |
| `DELETE` | `/api/admin/users/:id` | `protect`, `restrictTo('admin')` | `deleteUser` | `User`, `AuditLog` |
| `GET` | `/api/admin/audit-logs` | `protect`, `restrictTo('admin', 'manager')` | `getAuditLogs` | `AuditLog` |
| `GET` | `/api/admin/revenue` | `protect`, `restrictTo('admin', 'manager')` | `getAdminRevenueStats` | `Payment` |

#### 5. Managers (`/api/managers` — `backend/modules/manager/manager.routes.js`)
| Method | Path | Middlewares | Controller | Models |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/managers/dashboard` | `protect`, `restrictTo('admin', 'manager')` | `getManagerDashboardStats` | `User`, `Trainer`, `Report`, `Session` |
| `POST` | `/api/managers/notify` | `protect`, `restrictTo('admin', 'manager')` | `sendNotification` | `Notification` |
| `GET` | `/api/managers/trainers` | `protect`, `restrictTo('admin', 'manager')` | `getMonitoredTrainers` | `Trainer`, `User` |
| `GET` | `/api/managers/trainers/:id/monitor` | `protect`, `restrictTo('admin', 'manager')` | `getTrainerMonitorDetails` | `Trainer`, `User`, `Session`, `Report`, `AuditLog` |
| `GET` | `/api/managers/` | `protect`, `restrictTo('admin')` | `getAllManagers` | `Manager` |
| `POST` | `/api/managers/` | `protect`, `restrictTo('admin')` | `createManager` | `Manager` |
| `PUT` | `/api/managers/:id` | `protect`, `restrictTo('admin')` | `updateManagerStatus` | `Manager` |
| `DELETE` | `/api/managers/:id` | `protect`, `restrictTo('admin')` | `deleteManager` | `Manager` |

#### 6. Notifications (`/api/notifications` — `backend/modules/notifications/notification.routes.js`)
| Method | Path | Middlewares | Controller | Models |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/notifications/` | `protect` | `getMyNotifications` | `Notification` |
| `PUT` | `/api/notifications/read-all` | `protect` | `markAllAsRead` | `Notification` |
| `PUT` | `/api/notifications/:id/read` | `protect` | `markAsRead` | `Notification` |

#### 7. Reports (`/api/reports` — `backend/modules/reports/report.routes.js`)
| Method | Path | Middlewares | Controller | Models |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/reports/` | `protect`, `restrictTo('user')` | `createReport` | `Report` |
| `GET` | `/api/reports/` | `protect`, `restrictTo('admin', 'manager')` | `getAllReports` | `Report` |
| `PUT` | `/api/reports/:id/resolve` | `protect`, `restrictTo('admin', 'manager')` | `resolveReport` | `Report` |

#### 8. Food AI (`/api/food-ai` — `backend/modules/food-ai/foodai.routes.js`)
| Method | Path | Middlewares | Controller | Models |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/food-ai/generate-diet` | `protect`, `foodAiLimiter` | `generateFreeDietPlan` | `User` |
| `POST` | `/api/food-ai/analyze-image` | `protect`, `foodAiLimiter` | `analyzeFoodImage` | — |
| `POST` | `/api/food-ai/log` | `protect` | `logMeal` | `MealLog`, `NutritionLog` |
| `GET` | `/api/food-ai/history` | `protect` | `getMealHistory` | `MealLog` |

#### 9. Transformation (`/api/transformation` — `backend/modules/transformation/transformation.routes.js`)
| Method | Path | Middlewares | Controller | Models |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/transformation/analyze` | `protect`, `transformationLimiter` | `analyzeTransformation` | — |
| `POST` | `/api/transformation/generate-image` | `protect`, `transformationLimiter` | `generateTransformationImage` | — |

#### 10. Video Sessions (`/api/sessions` — `backend/modules/video/session.routes.js`)
| Method | Path | Middlewares | Controller | Models |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/sessions/slots` | `protect` (router-wide), `restrictTo('user')` | `getAvailableSlots` | `Session`, `User`, `Trainer` |
| `POST` | `/api/sessions/book` | `protect`, `restrictTo('user')` | `bookSession` | `Session`, `User`, `Trainer` |
| `GET` | `/api/sessions/my-sessions` | `protect`, `restrictTo('user', 'trainer')` | `getMySessions` | `Session` |

#### 11. Workouts & Plans (`/api/workouts` — `backend/modules/workout/workout.routes.js`)
| Method | Path | Middlewares | Controller | Models |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/workouts/plan` | `protect` (router-wide), `restrictTo('trainer', 'wellness_coach', 'admin')` | `createPlan` | `Plan`, `Workout`, `Diet`, `Trainer`, `User` |
| `POST` | `/api/workouts/custom-day` | `protect`, `restrictTo('client', 'user')` | `addClientCustomWorkoutDay` | `Plan`, `Workout` |
| `GET` | `/api/workouts/plan/:clientId` | `protect`, `restrictTo('trainer', 'wellness_coach', 'admin')` | `getClientPlan` | `Plan`, `Workout`, `Diet`, `Trainer`, `User` |
| `GET` | `/api/workouts/today` | `protect`, `restrictTo('client', 'user')` | `getTodaysWorkout` | `Plan`, `Workout`, `Diet` |
| `PATCH` | `/api/workouts/toggle-exercise` | `protect`, `restrictTo('client', 'user')` | `toggleExerciseStatus` | `Workout` |
| `PATCH` | `/api/workouts/toggle-meal` | `protect`, `restrictTo('client', 'user')` | `toggleMealStatus` | `Diet` |
| `GET` | `/api/workouts/my-plan` | `protect`, `restrictTo('client', 'user')` | `getFullPlan` | `Plan`, `Workout`, `Diet` |
| `GET` | `/api/workouts/my-assigned-plans` | `protect`, `restrictTo('trainer', 'wellness_coach', 'admin')` | `getTrainerAssignedPlans` | `Plan`, `Workout`, `Trainer` |
| `GET` | `/api/workouts/my-assigned-diet-plans` | `protect`, `restrictTo('trainer', 'wellness_coach', 'admin')` | `getTrainerAssignedDietPlans` | `Plan`, `Diet`, `Trainer` |

#### 12. Chat (`/api/chat` — `backend/modules/chat/chat.routes.js`)
| Method | Path | Middlewares | Controller | Models |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/chat/send` | `protect` (router-wide) | `sendMessage` | `Conversation`, `Message` |
| `POST` | `/api/chat/call-log` | `protect` | `logCall` | `Conversation`, `Message` |
| `GET` | `/api/chat/conversations` | `protect` | `getConversations` | `Conversation`, `User` |
| `GET` | `/api/chat/history/:otherUserId` | `protect` | `getMessages` | `Conversation`, `Message` |
| `PUT` | `/api/chat/mark-read/:senderId` | `protect` | `markChatAsRead` | `Message` |

#### 13. Nutrition (`/api/nutrition` — `backend/modules/nutrition/nutrition.routes.js`)
| Method | Path | Middlewares | Controller | Models |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/nutrition/:date` | `protect` (router-wide) | `getLogByDate` | `NutritionLog` |
| `POST` | `/api/nutrition/:date/meal/:mealIndex` | `protect` | `addMealItem` | `NutritionLog` |
| `PUT` | `/api/nutrition/:date/water` | `protect` | `updateWater` | `NutritionLog` |
| `PUT` | `/api/nutrition/:date/water-goal` | `protect` | `updateWaterGoal` | `NutritionLog` |

#### 14. Progress (`/api/progress` — `backend/modules/progress/progress.routes.js`)
| Method | Path | Middlewares | Controller | Models |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/progress/workouts` | `protect` | `saveWorkoutSession` | `WorkoutLog`, `ProgressLog` |
| `GET` | `/api/progress/workouts` | `protect` | `getWorkoutSessions` | `WorkoutLog` |
| `DELETE` | `/api/progress/workouts/:id` | `protect` | `deleteWorkoutSession` | `WorkoutLog` |
| `GET` | `/api/progress/exercises` | `protect` | `getExercises` | `CustomExercise` + `exerciseData.js` |
| `POST` | `/api/progress/exercises/custom` | `protect` | `createCustomExercise` | `CustomExercise` |
| `GET` | `/api/progress/exercise-stats/:name` | `protect` | `getExerciseAnalytics` | `WorkoutLog` |
| `POST` | `/api/progress/` | `protect` | `logProgress` | `ProgressLog`, `User` |
| `GET` | `/api/progress/` | `protect` | `getProgressHistory` | `ProgressLog`, `User`, `WorkoutLog` |
| `GET` | `/api/progress/:clientId` | `protect`, `restrictTo('trainer', 'wellness_coach', 'admin')` | `getClientProgress` | `ProgressLog`, `User`, `Trainer`, `WorkoutLog` |

#### 15. Schedule (`/api/schedule` — `backend/modules/schedule/schedule.routes.js`)
| Method | Path | Middlewares | Controller | Models |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/schedule/slots` | `protect` (router-wide), `restrictTo('trainer', 'wellness_coach')` | `createSlots` | `AvailabilitySlot` |
| `GET` | `/api/schedule/slots/my` | `protect`, `restrictTo('trainer', 'wellness_coach')` | `getMySlots` | `AvailabilitySlot` |
| `PATCH` | `/api/schedule/slots/:slotId/cancel` | `protect`, `restrictTo('trainer', 'wellness_coach')` | `cancelSlot` | `AvailabilitySlot`, `SlotBooking` |
| `GET` | `/api/schedule/bookings/slot/:slotId` | `protect`, `restrictTo('trainer', 'wellness_coach')` | `getSlotBookings` | `SlotBooking` |
| `PATCH` | `/api/schedule/bookings/:bookingId/respond` | `protect`, `restrictTo('trainer', 'wellness_coach')` | `respondToBooking` | `SlotBooking`, `AvailabilitySlot` |
| `GET` | `/api/schedule/slots/:slotId/verify-access` | `protect` | `verifySlotAccess` | `AvailabilitySlot`, `SlotBooking` |
| `GET` | `/api/schedule/my-trainer-id` | `protect`, `restrictTo('user')` | `getMyTrainerUserId` | `User`, `Trainer` |
| `GET` | `/api/schedule/slots` | `protect`, `restrictTo('user')` | `getOpenSlots` | `AvailabilitySlot` |
| `POST` | `/api/schedule/bookings` | `protect`, `restrictTo('user')` | `requestBooking` | `SlotBooking`, `AvailabilitySlot`, `User` |
| `GET` | `/api/schedule/bookings/my` | `protect`, `restrictTo('user')` | `getMyBookings` | `SlotBooking` |
| `PATCH` | `/api/schedule/bookings/:bookingId/cancel` | `protect`, `restrictTo('user')` | `cancelBooking` | `SlotBooking`, `AvailabilitySlot` |

#### 16. Payment (`/api/payment` — `backend/modules/payment/payment.routes.js`)
| Method | Path | Middlewares | Controller | Models |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/payment/webhook` | `express.raw({ type: 'application/json' })` *(Note: `server.js` already ran `express.json` globally — to inspect in Phase 4!)* | `handleRazorpayWebhook` | `Payment`, `User`, `Trainer` |
| `POST` | `/api/payment/create-order` | `protect` | `createOrder` | `Payment`, `Trainer` |
| `POST` | `/api/payment/verify` | `protect` | `verifyPayment` | `Payment`, `User`, `Trainer` |
| `GET` | `/api/payment/key` | `protect` | `getRazorpayKey` | — |
| `GET` | `/api/payment/admin/subscriptions` | `protect`, `restrictTo('admin')` | `getAllSubscriptions` | `Payment`, `User` |
| `POST` | `/api/payment/trainer-subscription/create-order` | `protect`, `restrictTo('trainer', 'wellness_coach')` | `createTrainerSubscriptionOrder` | `Payment`, `Trainer` |
| `POST` | `/api/payment/trainer-subscription/verify` | `protect`, `restrictTo('trainer', 'wellness_coach')` | `verifyTrainerSubscription` | `Payment`, `Trainer` |
| `GET` | `/api/payment/trainer-transactions` | `protect`, `restrictTo('trainer', 'wellness_coach')` | `getTrainerTransactions` | `Payment` |

#### 17. Payouts (`/api/payouts` — `backend/modules/payouts/payout.routes.js`)
| Method | Path | Middlewares | Controller | Models |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/payouts/request` | `protect`, `restrictTo('trainer', 'wellness_coach')` | `requestPayout` | `Payout`, `Trainer` |
| `GET` | `/api/payouts/my-payouts` | `protect`, `restrictTo('trainer', 'wellness_coach')` | `getTrainerPayouts` | `Payout` |
| `GET` | `/api/payouts/all` | `protect`, `restrictTo('admin')` | `getAllPayouts` | `Payout`, `Trainer` |
| `PATCH` | `/api/payouts/:id/process` | `protect`, `restrictTo('admin')` | `processPayout` | `Payout`, `Trainer` |

#### 18. AI / RAG (`/api/ai` — `backend/modules/rag/rag.routes.js`)
| Method | Path | Middlewares | Handler | Models |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/ai/chat/history` | `protect` | Inline (`rag.routes.js:19`) | `AIChat` |
| `GET` | `/api/ai/chat/history/:chatId` | `protect` | Inline (`rag.routes.js:31`) | `AIChat` |
| `DELETE` | `/api/ai/chat/history/:chatId` | `protect` | Inline (`rag.routes.js:42`) | `AIChat` |
| `POST` | `/api/ai/chat` | `aiChatLimiter`, `protect` | Inline (`rag.routes.js:53`) + `askRAGChatbot` | `AIChat` |

---

### 3.3 Backend Models (21 Files)
1. `AuditLog` — `backend/modules/admin/audit.model.js`
2. `Conversation`, `Message` — `backend/modules/chat/chat.model.js`
3. `MealLog` — `backend/modules/food-ai/meallog.model.js`
4. `Manager` — `backend/modules/manager/manager.model.js`
5. `Notification` — `backend/modules/notifications/notification.model.js`
6. `NutritionLog` — `backend/modules/nutrition/nutrition.model.js`
7. `Payment` — `backend/modules/payment/payment.model.js`
8. `Payout` — `backend/modules/payouts/payout.model.js`
9. `Diet` — `backend/modules/plans/diet.model.js`
10. `Plan` — `backend/modules/plans/plan.model.js`
11. `CustomExercise` — `backend/modules/progress/customExercise.model.js`
12. `ProgressLog` — `backend/modules/progress/progress.model.js`
13. `WorkoutLog` — `backend/modules/progress/workoutLog.model.js`
14. `AIChat` — `backend/modules/rag/aichat.model.js`
15. `Report` — `backend/modules/reports/report.model.js`
16. `AvailabilitySlot` — `backend/modules/schedule/availabilitySlot.model.js`
17. `SlotBooking` — `backend/modules/schedule/slotBooking.model.js`
18. `Trainer` — `backend/modules/trainers/trainer.model.js`
19. `User` — `backend/modules/users/user.model.js`
20. `Session` — `backend/modules/video/session.model.js`
21. `Workout` — `backend/modules/workout/workout.model.js`

*(Note: `backend/modules/subscriptions/` directory exists on disk with 0 files — empty legacy folder).*

---

## 4. Socket.IO Event Inventory

### 4.1 Server Connection & Auth (`backend/server.js:167-345`)
- Middleware `io.use`: reads `jwt` cookie from `socket.request.headers.cookie`, verifies via `jwt.verify(token, process.env.JWT_SECRET)`, assigns `socket.user`.

### 4.2 Chat Events
| Event | Emitter(s) | Listener(s) | Notes |
| :--- | :--- | :--- | :--- |
| `join_chat` | Client (`ChatWindowPage.jsx:57`) | Server (`server.js:185`) | Joins `chatId` if `chatId.includes(socket.user.userId)` |
| `send_message` | Client (`ChatWindowPage.jsx:109`) | Server (`server.js:196`) | Rate-limited (500ms); forwards `receive_message` |
| `receive_message` | Server (`server.js:204`) | Client (`ChatWindowPage.jsx:75`, `SocketContext.jsx:85`) | Updates chat UI & shows browser notification |
| `message_delivered` | Server (`server.js:207`) | Client (`ChatWindowPage.jsx:76`) | Emitted back to sender if `onlineUsers.has(receiverId)` |
| `mark_messages_read` | Client (`ChatWindowPage.jsx:43,62`) | Server (`server.js:211`) | Forwards to `senderId` room |
| `messages_read_by_receiver` | Server (`server.js:212`) | Client (`ChatWindowPage.jsx:77`) | Updates read receipts in `ChatWindowPage` |
| `error_message` | Server (`server.js:188,200,221`) | *(No client listener found!)* | Client does not subscribe to `error_message` |

### 4.3 User Presence & 1-to-1 WebRTC Call Events
| Event | Emitter(s) | Listener(s) | Notes |
| :--- | :--- | :--- | :--- |
| `setup_user` | Client (`SocketContext.jsx:78`) | Server (`server.js:218`) | Uses `socket.user.userId`; joins room & updates `onlineUsers` |
| `initiate_call` | *(No frontend emitter found — check `ChatWindowPage.jsx`/`VideoCallModal.jsx` in Phase 1/2!)* | Server (`server.js:227`) | Sends `incoming_call` to `receiverId` |
| `incoming_call` | Server (`server.js:228`) | Client (`GlobalCallListener.jsx:31`) | Pops up incoming call UI |
| `accept_call` | Client (`GlobalCallListener.jsx:44`) | Server (`server.js:231`) | Emits `call_accepted` to `callerId` |
| `call_accepted` | Server (`server.js:232`) | *(No client listener found!)* | Check `VideoCallModal.jsx` in Phase 2 |
| `reject_call` | Client (`GlobalCallListener.jsx:52`) | Server (`server.js:235`) | Emits `call_rejected` to `callerId` |
| `call_rejected` | Server (`server.js:236`) | Client (`GlobalCallListener.jsx:33`) | Closes ringing modal |
| `end_call` | Client (`VideoCallModal.jsx:75`) | Server (`server.js:239`) | Emits `call_ended` to `targetId` |
| `call_ended` | Server (`server.js:240`) | Client (`GlobalCallListener.jsx:32`, `VideoCallModal.jsx:174`) | Closes active/incoming call |
| `webrtc_offer` | Client (`VideoCallModal.jsx:122`) | Server (`server.js:243`) -> Client (`VideoCallModal.jsx:171`) | Relay `{ offer }` |
| `webrtc_answer` | Client (`VideoCallModal.jsx:148`) | Server (`server.js:247`) -> Client (`VideoCallModal.jsx:172`) | Relay `{ answer }` |
| `webrtc_ice_candidate` | Client (`VideoCallModal.jsx:106`) | Server (`server.js:251`) -> Client (`VideoCallModal.jsx:173`) | Relay `{ candidate }` |

### 4.4 Group Video Room Events (`GroupSessionPage.jsx` <-> `server.js`)
| Event | Emitter(s) | Listener(s) | Notes |
| :--- | :--- | :--- | :--- |
| `join_video_room` | Client (`GroupSessionPage.jsx:183`) | Server (`server.js:256`) | Joins `roomId`, tracks `videoRooms` |
| `request_peers` | Client (`GroupSessionPage.jsx:296`) | Server (`server.js:280`) | Re-requests `existing_peers` |
| `existing_peers` | Server (`server.js:271,290`) | Client (`GroupSessionPage.jsx:190`) | List of peers already in room |
| `peer_joined` | Server (`server.js:275`) | Client (`GroupSessionPage.jsx:228`) | Notifies existing peers |
| `room_offer` | Client (`GroupSessionPage.jsx:215`) | Server (`server.js:293`) -> Client (`GroupSessionPage.jsx:246`) | Targets peer socket in `videoRooms` |
| `room_answer` | Client (`GroupSessionPage.jsx:255`) | Server (`server.js:300`) -> Client (`GroupSessionPage.jsx:267`) | Targets peer socket in `videoRooms` |
| `room_ice` | Client (`GroupSessionPage.jsx:123`) | Server (`server.js:307`) -> Client (`GroupSessionPage.jsx:276`) | Targets peer socket in `videoRooms` |
| `leave_video_room` | Client (`GroupSessionPage.jsx:302,340`) | Server (`server.js:314`) | Removes user from `videoRooms` |
| `peer_left` | Server (`server.js:321,337`) | Client (`GroupSessionPage.jsx:288`) | Fired on `leave_video_room` or `disconnect` |

### 4.5 HTTP-Triggered Socket Notifications (`req.io`)
| Event | Emitter(s) | Listener(s) | Notes |
| :--- | :--- | :--- | :--- |
| `receive_notification` | Server (`manager.controller.js:159`) | *(No client listener found!)* | `NotificationDropdown` relies on polling/fetch? Verify in Phase 1/2 |
| `booking_rejected` | Server (`schedule.controller.js:497`) | Client (`SocketContext.jsx:102`) | Shows desktop notification if tab unfocused |
| `booking_accepted` | Server (`schedule.controller.js:509`) | Client (`SocketContext.jsx:112`) | Shows desktop notification if tab unfocused |

---

## 5. Complete File Checklist (Baseline for Phases 1–6)

All **104** `frontend/src` files and **81** `backend` files are catalogued below with initial status `INVENTORIED (Pending Phases 1–6 Audit)`.

### Frontend (`frontend/src`)
- Entry & Global: `App.jsx`, `main.jsx`, `index.css`, `styles/tokens.css`
- Contexts: `AuthContext.jsx`, `SocketContext.jsx`, `ThemeContext.jsx`, `ToastContext.jsx`
- Services & Utils: `features/client/services/nutrition.service.js`, `shared/utils/api.js`, `shared/utils/nutritionCalculator.js`, `features/client/components/workout-tracker/workoutUtils.js`
- Layouts: `AuthLayout.jsx`, `ClientAppLayout.jsx`, `DashboardLayout.jsx`, `MainLayout.jsx`
- Shared Components (22): `AdaptiveText.jsx`, `Avatar.jsx`, `Badge.jsx`, `Button.jsx`, `Card.jsx`, `EditorialPrimitives.jsx`, `EmptyState.jsx`, `ErrorBoundary.jsx`, `Footer.jsx`, `GlobalCallListener.jsx`, `GlobalLoader.jsx`, `Input.jsx`, `Modal.jsx`, `Navbar.jsx`, `NotificationDropdown.jsx`, `ProtectedRoute.jsx`, `RecruiterGuideModal.jsx`, `ScrollReveal.jsx`, `Skeleton.jsx`, `Table.jsx`, `Toast.jsx`, `VideoCallModal.jsx`
- Feature Components/Sections (7): `BeforeAfterSlider.jsx`, `CustomExerciseModal.jsx`, `ExerciseHistoryModal.jsx`, `ExerciseSelectorModal.jsx`, `HevyWorkoutSection.jsx`, `PastWorkoutsFeed.jsx`, `RestTimerPill.jsx`, `PricingSection.jsx`
- Auth Pages (9): `AdminLoginPage.jsx`, `EmailVerifyPage.jsx`, `ForgotPasswordPage.jsx`, `LoginPage.jsx`, `RegisterPage.jsx`, `ResetPasswordPage.jsx`, `TrainerLoginPage.jsx`, `TrainerRegisterPage.jsx`, `TrainerResubmitPage.jsx`
- Client Pages (17): `AIAssistantPage.jsx`, `ChatListPage.jsx`, `ChatWindowPage.jsx`, `CheckoutPage.jsx`, `ClientDashboardPage.jsx`, `ClientProfilePage.jsx`, `ClientSettingsPage.jsx`, `FoodAIPage.jsx`, `FreeDietPlanPage.jsx`, `GroupSessionPage.jsx`, `LandingPage.jsx`, `MyCoachPage.jsx`, `MyPlansPage.jsx`, `NutritionTrackerPage.jsx`, `ProgressTrackerPage.jsx`, `SchedulePage.jsx`, `SubscriptionPlansPage.jsx`, `TransformPreviewPage.jsx` *(18 files under `client/pages`)*
- Trainer Pages (12): `CertificatesPage.jsx`, `ClientListPage.jsx`, `ClientProgressDashboardPage.jsx`, `DietPlansPage.jsx`, `EarningsPage.jsx`, `TrainerDashboardPage.jsx`, `TrainerListingPage.jsx`, `TrainerPlanBuilderPage.jsx`, `TrainerProfileEditPage.jsx`, `TrainerPublicProfilePage.jsx`, `TrainerSchedulePage.jsx`, `WorkoutPlansPage.jsx`
- Admin Pages (8): `AdminDashboardPage.jsx`, `AuditLogsPage.jsx`, `ManagerManagementPage.jsx`, `PayoutManagementPage.jsx`, `RevenueReportsPage.jsx`, `SubscriptionManagementPage.jsx`, `TrainerApprovalsPage.jsx`, `UserManagementPage.jsx`
- Manager Pages (5): `ManagerApprovalsPage.jsx`, `ManagerDashboardPage.jsx`, `ManagerLoginPage.jsx`, `ManagerReportsPage.jsx`, `TrainerMonitorPage.jsx`
- Assets (6): `grow-purpose-coach.png`, `hero.png`, `pyro-coach.png`, `react.svg`, `running_athlete.json`, `vite.svg`

### Backend (`backend/`)
- Core & Config: `.env`, `.env.example`, `.gitignore`, `package.json`, `package-lock.json`, `server.js`, `config/db.js`, `config/gemini.js`
- Middleware & Shared & Validators: `middleware/authenticate.js`, `middleware/authorize.js`, `middleware/upload.js`, `shared/services/storage.service.js`, `shared/utils/audit.logger.js`, `utils/escapeRegex.js`, `validators/auth.schemas.js`, `validators/validateRequest.js`
- Scripts: `scripts/build-exercise-database.js`, `scripts/seed-demo-accounts.js`, `scripts/upload-workout-videos.js`
- Modules:
  - `admin/`: `admin.controller.js`, `admin.routes.js`, `audit.controller.js`, `audit.model.js`
  - `auth/`: `auth.controller.js`, `auth.routes.js`, `auth.service.js`
  - `chat/`: `chat.controller.js`, `chat.model.js`, `chat.routes.js`
  - `food-ai/`: `foodai.controller.js`, `foodai.routes.js`, `meallog.model.js`
  - `manager/`: `manager.controller.js`, `manager.model.js`, `manager.routes.js`
  - `notifications/`: `notification.controller.js`, `notification.model.js`, `notification.routes.js`
  - `nutrition/`: `nutrition.controller.js`, `nutrition.model.js`, `nutrition.routes.js`
  - `payment/`: `payment.controller.js`, `payment.model.js`, `payment.routes.js`
  - `payouts/`: `payout.controller.js`, `payout.model.js`, `payout.routes.js`
  - `plans/`: `diet.model.js`, `plan.model.js`
  - `progress/`: `customExercise.model.js`, `exerciseData.js`, `progress.controller.js`, `progress.model.js`, `progress.routes.js`, `workoutLog.model.js`
  - `rag/`: `aichat.model.js`, `knowledge_base.txt`, `rag.routes.js`, `rag.service.js`
  - `reports/`: `report.controller.js`, `report.model.js`, `report.routes.js`
  - `schedule/`: `availabilitySlot.model.js`, `schedule.controller.js`, `schedule.routes.js`, `slotBooking.model.js`
  - `trainers/`: `trainer.controller.js`, `trainer.model.js`, `trainer.routes.js`
  - `transformation/`: `transformation.controller.js`, `transformation.routes.js`
  - `users/`: `user.controller.js`, `user.model.js`, `user.routes.js`, `user.service.js`
  - `video/`: `session.controller.js`, `session.model.js`, `session.routes.js`
  - `workout/`: `workout.controller.js`, `workout.model.js`, `workout.routes.js`
