# FITFORGE REDESIGN CHECKLIST — EDITORIAL MONOCHROME SYSTEM

> **Tracking progress for full editorial redesign across all roles, pages, and components.**
> Based on REF-A (monochrome editorial poster) + REF-B (glass panel client dashboard).
> Updated after each phase.

---

## Progress Overview
- **Phase 0: Setup & Baseline Audit** — `[COMPLETED]`
- **Phase 1: Redesign Checklist Seeded** — `[COMPLETED]`
- **Phase 2: Tokens, Typography, Theme & Design System** — `[COMPLETED]`
- **Phase 3: Core Primitives System** — `[COMPLETED]`
- **Phase 4: Layouts & Navigation** — `[COMPLETED]`
- **Phase 5: Page Inventory Migration** — `[IN PROGRESS]`
  - Public Pages: In Progress
  - Auth Pages
  - Client Role Pages
  - Trainer & Coach Pages
  - Admin Pages
  - Manager Pages
  - Unrouted Pages & Sections
- **Phase 6: Polish, Motion, A11y & Meta Pass** — `[NOT STARTED]`
- **Phase 7: QA Gate & Final Report** — `[NOT STARTED]`

---

## Detailed Page & Component Inventory Matrix

| Page / Component | Route | Role / Scope | Key States | Breakpoints (360, 390, 768, 1024, 1280, 1440, 1920) | Status | Notes |
|---|---|---|---|---|---|---|
| **LandingPage** | `/` | Public (MainLayout) | 6 slides (0-5), video bg, slide indicators, pause/play | Verified mobile 360-1920 | Pending | Keep hero-bg.mp4, wheel/touch mechanics, add video poster + pause |
| **FreeDietPlanPage** | `/free-diet-plan` | Public (MainLayout) | Gate screen, 5-step wizard, macros, day tabs, print PDF | Stacked on mobile | Pending | Fix React Hooks order bug, remove font-mono |
| **TransformPreviewPage** | `/transform-preview` | Public (MainLayout) | 4 photo slots, goal, timeline, results tabs, AI cards | Grid to 1-col on mobile | Pending | Replace orange gradients with greyscale ramp |
| **TrainerListingPage** | `/trainers` | Public (MainLayout) | Segmented control, filters, cards grid, skeleton, empty | 1-col mobile, 3-col desktop | Pending | Editorial cards, remove brutalist mono crosshairs |
| **TrainerPublicProfilePage** | `/trainers/:id` | Public (MainLayout) | Hero, stats, about, availability calendar, pricing | Stacked mobile | Pending | EditorialHero + PlusChips |
| **SubscriptionPlansPage** | `/plans` | Public (MainLayout) | Plan toggle (monthly/annual), feature matrix, FAQ accordion | Responsive matrix/cards | Pending | Over video background with scrim |
| **NotFoundPage** | `*` | Public | Giant 404, Syne display, CTA | Centered all sizes | Pending | HeroComposition primitive |
| **LoginPage** | `/auth/login` | Auth | Form errors (Zod), loading, Google SSO | Centered glass card | Pending | Add zod, remove SVG lines/orange orbs, add athlete photo |
| **RegisterPage** | `/auth/register` | Auth | 4 steps (details, OTP, profile, body), error, success | Stepper + MetaCorner | Pending | 6-box OtpInput, clean multi-step wizard |
| **TrainerLoginPage** | `/auth/trainer-login` | Auth | Form errors, loading | Centered card | Pending | Monochrome editorial card |
| **TrainerRegisterPage** | `/auth/trainer-register` | Auth | 4 steps, file upload, form errors | Stepper + FileDrop | Pending | Self-hosted Inter Tight, MetaCorner |
| **TrainerResubmitPage** | `/auth/trainer-resubmit` | Auth | Status alert, document re-upload | Single column | Pending | Tokenized badges & file inputs |
| **AdminLoginPage** | `/auth/admin/login` | Auth | Form errors, loading | Centered card | Pending | Minimalist black/white editorial |
| **ManagerLoginPage** | `/manager/login` | Auth | Form errors, loading | Centered card | Pending | Minimalist black/white editorial |
| **ForgotPasswordPage** | `/auth/forgot-password` | Auth (AuthLayout) | Initial, loading, email sent state | Centered card | Pending | AuthLayout token update |
| **ResetPasswordPage** | `/auth/reset-password` | Auth (AuthLayout) | Form, password mismatch, success | Centered card | Pending | AuthLayout token update |
| **EmailVerifyPage** | `/auth/verify-email` | Auth (AuthLayout) | Verifying, success, resend | Centered card | Pending | Document demo status, token update |
| **ClientDashboardPage** | `/dashboard` | Client (ClientAppLayout) | Greeting, Quick Actions 2x2, Kcal ring + macros, Journey, Robot FAB | Approved layout preserved | Pending | Calm rest-day state, ≥85% headline visible, token re-skin |
| **MyPlansPage** | `/dashboard/plans` | Client (ClientAppLayout) | Workout accordion, Diet tab, preview banner, modals | Responsive tabs & list | Pending | Remove stray attributes, token styling |
| **ProgressTrackerPage** | `/dashboard/progress` | Client (ClientAppLayout) | Metrics & gallery tabs, SVG charts, check-in modal | Responsive charts | Pending | Greyscale SVG ramp, unified modals |
| **NutritionTrackerPage** | `/dashboard/nutrition` | Client (ClientAppLayout) | Date nav, ring, macro bars, water widget, add food | Stacked widgets on mobile | Pending | Greyscale ramp macros, clean tokens |
| **FoodAIPage** | `/dashboard/food-ai` | Client (ClientAppLayout) | Upload, scanning animation, results, history, free lock | Responsive layout | Pending | Clean duplicate keys, zone animations |
| **ChatListPage** | `/dashboard/chat` | Client (ClientAppLayout) | Conversation list, search, unread badges, empty | Full-screen on mobile | Pending | 2-view responsive pattern on mobile |
| **ChatWindowPage** | `/dashboard/chat/:id` | Client (ClientAppLayout) | Message thread, input bar, typing, attachments | Full-screen dvh on mobile | Pending | Black user bubble, glass other bubble |
| **AIAssistantPage** | `/dashboard/ai` | Client (ClientAppLayout) | Sidebar prompt history, stream response, input bar | dvh mobile layout | Pending | Replace emoji icons with Lucide |
| **MyCoachPage** | `/dashboard/coach` | Client (ClientAppLayout) | Coach card, actions, stats, sessions, rating modal | Stacked mobile | Pending | HeroComposition header |
| **GroupSessionPage** | `/dashboard/video/:sessionId` | Client (ClientAppLayout) | Lobby, participant grid, controls, chat side panel | dvh full screen | Pending | Dark glass takeover, no orange gradients |
| **SchedulePage** | `/dashboard/schedule` | Client (ClientAppLayout) | Calendar grid, slot picker, booking confirmation | Stacked mobile | Pending | Tokenized calendar controls |
| **CheckoutPage** | `/dashboard/subscription` | Client (ClientAppLayout) | Step 1 coach select, Step 2 pay, Razorpay modal | 2-step wizard | Pending | Razorpay theme #0B0B0C |
| **ClientSettingsPage** | `/dashboard/settings` | Client (ClientAppLayout) | Profile, notifications, security, preferences | 1-col mobile, tabs desktop | Pending | Fix "Push Notifi cations" typo |
| **ClientProfilePage** | `/dashboard/profile` | Client (ClientAppLayout) | Avatar, stats, bio, edit form | Stacked mobile | Pending | Tokenized inputs & badge |
| **TrainerDashboardPage** | `/trainer/dashboard` | Trainer (DashboardLayout) | 4 stat tiles, upcoming sessions, unread modal | 2x2 grid to 1-col | Pending | DashboardLayout unified rail |
| **ClientListPage** | `/trainer/clients` | Trainer (DashboardLayout) | Search, client table, filter, empty state | Table → stacked cards <768 | Pending | Shared Table component |
| **ClientProgressDashboardPage** | `/trainer/analytics/:clientId` | Trainer (DashboardLayout) | Charts, metrics, workout history, diet compliance | Responsive grid | Pending | Greyscale charts |
| **WorkoutPlansPage** | `/trainer/workout-plans` | Trainer (DashboardLayout) | Plan list, search, create button, card grid | Responsive grid | Pending | Tokenized cards & actions |
| **DietPlansPage** | `/trainer/diet-plans` | Trainer (DashboardLayout) | Diet plan list, search, create button, card grid | Responsive grid | Pending | Tokenized cards & actions |
| **TrainerPlanBuilderPage** | `/trainer/plans/build/:id` | Trainer (DashboardLayout) | 3 tabs (workout, diet, targets), exercise builder | Responsive tabs & forms | Pending | Standardized Input & Select |
| **TrainerSchedulePage** | `/trainer/schedule` | Trainer (DashboardLayout) | Availability slot creator, calendar, bookings list | Responsive grid | Pending | Standardized controls |
| **EarningsPage** | `/trainer/earnings` | Trainer (DashboardLayout) | Locked state, withdraw modal, earnings bar chart, history | Responsive cards & chart | Pending | Greyscale bar chart, shared modal |
| **TrainerProfileEditPage** | `/trainer/profile` | Trainer (DashboardLayout) | Avatar, bio, specialties, pricing inputs, save | Multi-col to 1-col | Pending | Standardized inputs |
| **CertificatesPage** | `/trainer/certificates` | Trainer (DashboardLayout) | Certificate list, upload modal, verification status | Responsive cards | Pending | Tokenized status badges |
| **AdminDashboardPage** | `/admin` | Admin (DashboardLayout) | Stat tiles, revenue graph, recent transactions modal | Unified glass rail | Pending | Replace light/dark toggle logic |
| **TrainerApprovalsPage** | `/admin/approvals` | Admin (DashboardLayout) | Pending trainer table, document viewer modal, approve/reject | Table → cards <768 | Pending | Shared Table, confirm dialog |
| **UserManagementPage** | `/admin/users` | Admin (DashboardLayout) | User table, role filter, side-out detail drawer, pagination | Table → cards <768 | Pending | Shared Table & Drawer |
| **ManagerManagementPage** | `/admin/managers` | Admin (DashboardLayout) | Manager table, create manager modal, permissions | Table → cards <768 | Pending | Shared Table & Modal |
| **PayoutManagementPage** | `/admin/payouts` | Admin (DashboardLayout) | Payout requests table, pay/reject modals, batch actions | Table → cards <768 | Pending | Shared Table & Modals |
| **RevenueReportsPage** | `/admin/revenue` | Admin (DashboardLayout) | Revenue filters, charts, breakdown table, export | Responsive charts & table | Pending | Greyscale data visualizations |
| **SubscriptionManagementPage**| `/admin/subscriptions` | Admin (DashboardLayout) | Subscriptions table, cancel/edit modal | Table → cards <768 | Pending | Shared Table, document demo data |
| **AuditLogsPage** | `/admin/audit-logs` | Admin (DashboardLayout) | Filterable log stream, json viewer | Responsive list/table | Pending | Monospace log details |
| **ManagerDashboardPage** | `/manager/dashboard` | Manager (DashboardLayout) | Stat tiles, active trainer queue, notify modal | Responsive grid | Pending | Shared dashboard components |
| **ManagerApprovalsPage** | `/manager/approvals` | Manager (DashboardLayout) | Review queue, verification modal | Table → cards <768 | Pending | Shared Table & Modal |
| **ManagerReportsPage** | `/manager/reports` | Manager (DashboardLayout) | Incident reports table, detail side panel | Table → cards <768 | Pending | Shared Table & Side panel |
| **TrainerMonitorPage** | `/manager/monitor` | Manager (DashboardLayout) | Live sessions table, monitor modal | Table → cards <768 | Pending | Shared Table & Modal |
| **GlobalCallListener & Modal** | Global | Global Overlay | Incoming call banner, ring animation, accept/decline | Centered modal & toast | Pending | Greyscale chrome + safe call colors |
| **VideoCallModal** | Global | Video Call | Full screen video overlay, mute/camera/hangup controls | dvh takeover | Pending | Dark glass takeover |
| **Unrouted Pages & Sections** | Internal | Unrouted components | TransformPage, ProgressPage, ClientRegisterPage, VideoSessionPage, FeaturesSection, TrainersSection, FreeDietSection | Responsive | Pending | Fix TransformPage quote syntax |

---

## Layouts & Navigation Checklist
- [ ] **MainLayout**: Navbar transparent over hero → glass blur on scroll; editorial links with `+` separators; oversized FITFORGE wordmark footer; handles `isHome` and `landingSlideChange`.
- [ ] **AuthLayout**: Centered frosted-glass card on seamless grey gradient canvas; wordmark + "CONNECT · TRAIN · TRANSFORM" meta line; accessible error announcements.
- [ ] **ClientAppLayout**: Top editorial nav (Home + Today + Plan + Coach + Nutrition + Food AI + Progress); profile dropdown; mobile top bar + mobile 5-item bottom glass nav with "More" drawer; floating AI robot FAB at bottom-right (z-110).
- [ ] **DashboardLayout (Trainer, Coach, Admin, Manager)**: Unified collapsible glass rail (72px collapsed / 248px expanded); top bar with notifications & profile; mobile bottom tab bar (max 5 items + "More" sheet).
- [ ] **Full-Screen Takeovers**: GroupSessionPage & VideoSessionPage with dark glass over near-black canvas, functional call action buttons (accept green / decline red), no orange gradients.

---

## Component System Checklist
- [ ] **Design Tokens (`src/styles/tokens.css`)**: Mid-grey studio canvas, dense variant, ink scale, 3 glass levels, text-safe status, 8-pt space scale, z-index scale.
- [ ] **Tailwind Config Extension**: Map tokens to Tailwind utilities.
- [ ] **Typography**: Self-hosted Inter Tight (400/500/600/700 woff2) + Syne display numerals & wordmark. Remove Bebas Neue and font-mono usages.
- [ ] **Button**: Unified variants: Primary Black Pill, Secondary Glass Pill, Ghost/Tertiary, Danger Outline.
- [ ] **Card**: Glass L1 / L2 tiles with subtle 1px border.
- [ ] **Modal**: Glass L3 modal on desktop, bottom sheet on mobile (<768px), focus trap & Esc support.
- [ ] **Input / Select / Textarea / PasswordInput / OtpInput / FileDrop**: 52px height, 16px radius, eyebrow label above, 16px text size (no iOS zoom), error states with aria-describedby.
- [ ] **Table**: Eyebrow header, 56px rows, sticky header, hover, automatic stacked cards below 768px.
- [ ] **EmptyState**: Icon chip, bold headline, single description line, primary CTA.
- [ ] **Editorial Primitives**:
  - `EditorialHeadline` (tight heavy grotesk, letter-spacing -0.04em, line-height 0.9, behind-subject mode)
  - `LabelStack` & `LabelBox` (`box-decoration-break: clone`, white rectangle with black text)
  - `PlusChip` & `CombinedTags` (black circle with white `+`)
  - `MetaCorner` & `Counter` (tiny regular text top corners "01 / 06")
  - `HeroComposition` (canvas + headline + cutout/athlete + labels + meta)
  - `StatTile`, `MacroTile`, `Ring`, `ProgressBar`, `SegmentedControl`, `Tabs`, `Accordion`, `StatusPill`.
- [ ] **Toast System**: Single unified black pill toast system (Toast.jsx + ToastContext).
