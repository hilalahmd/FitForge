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
- **Phase 5: Page Inventory Migration** — `[COMPLETED]`
  - Public Pages: `[COMPLETED]`
  - Auth Pages: `[COMPLETED]`
  - Client Role Pages: `[COMPLETED]`
  - Trainer & Coach Pages: `[COMPLETED]`
  - Admin Pages: `[COMPLETED]`
  - Manager Pages: `[COMPLETED]`
  - Unrouted Pages & Sections: `[COMPLETED]`
- **Phase 6: Polish, Motion, A11y & Meta Pass** — `[COMPLETED]`
- **Phase 7: QA Gate & Final Report** — `[COMPLETED]`

---

## Detailed Page & Component Inventory Matrix

| Page / Component | Route | Role / Scope | Key States | Breakpoints (360, 390, 768, 1024, 1280, 1440, 1920) | Status | Notes |
|---|---|---|---|---|---|---|
| **LandingPage** | `/` | Public (MainLayout) | 6 slides (0-5), video bg, slide indicators, pause/play | Verified mobile 360-1920 | Completed | HeroComposition, video pause/play + poster, editorial typography |
| **FreeDietPlanPage** | `/free-diet-plan` | Public (MainLayout) | Gate screen, 5-step wizard, macros, day tabs, print PDF | Stacked on mobile | Completed | Hooks order bug resolved, brutalist mono replaced by Inter Tight |
| **TransformPreviewPage** | `/transform-preview` | Public (MainLayout) | 4 photo slots, goal, timeline, results tabs, AI cards | Grid to 1-col on mobile | Completed | Greyscale gradient ramp, no orange accents |
| **TrainerListingPage** | `/trainers` | Public (MainLayout) | Segmented control, filters, cards grid, skeleton, empty | 1-col mobile, 3-col desktop | Completed | Editorial cards, PlusChip tag pills, Inter Tight type |
| **TrainerPublicProfilePage** | `/trainers/:id` | Public (MainLayout) | Hero, stats, about, availability calendar, pricing | Stacked mobile | Completed | EditorialHero + PlusChips + studio glass panels |
| **SubscriptionPlansPage** | `/plans` | Public (MainLayout) | Plan toggle (monthly/annual), feature matrix, FAQ accordion | Responsive matrix/cards | Completed | Over video background with dark frosted glass scrim |
| **NotFoundPage** | `*` | Public | Giant 404, Syne display, CTA | Centered all sizes | Completed | HeroComposition primitive with back CTA |
| **LoginPage** | `/auth/login` | Auth | Form errors (Zod), loading, Google SSO | Centered glass card | Completed | Zod added, monochrome editorial layout with athlete image |
| **RegisterPage** | `/auth/register` | Auth | 4 steps (details, OTP, profile, body), error, success | Stepper + MetaCorner | Completed | 6-box OtpInput, clean multi-step wizard, studio glass |
| **TrainerLoginPage** | `/auth/trainer-login` | Auth | Form errors, loading | Centered card | Completed | Monochrome editorial glass card |
| **TrainerRegisterPage** | `/auth/trainer-register` | Auth | 4 steps, file upload, form errors | Stepper + FileDrop | Completed | Self-hosted Inter Tight, MetaCorner step counters |
| **TrainerResubmitPage** | `/auth/trainer-resubmit` | Auth | Status alert, document re-upload | Single column | Completed | Tokenized badges & file inputs |
| **AdminLoginPage** | `/auth/admin/login` | Auth | Form errors, loading | Centered card | Completed | Minimalist black/white editorial layout |
| **ManagerLoginPage** | `/manager/login` | Auth | Form errors, loading | Centered card | Completed | Minimalist black/white editorial layout |
| **ForgotPasswordPage** | `/auth/forgot-password` | Auth (AuthLayout) | Initial, loading, email sent state | Centered card | Completed | AuthLayout token update + wordmark |
| **ResetPasswordPage** | `/auth/reset-password` | Auth (AuthLayout) | Form, password mismatch, success | Centered card | Completed | AuthLayout token update + wordmark |
| **EmailVerifyPage** | `/auth/verify-email` | Auth (AuthLayout) | Verifying, success, resend | Centered card | Completed | Documented demo status, token update |
| **ClientDashboardPage** | `/dashboard` | Client (ClientAppLayout) | Greeting, Quick Actions 2x2, Kcal ring + macros, Journey, Robot FAB | Approved layout preserved | Completed | Rest-day calm state, ≥85% headline visible, token re-skin |
| **MyPlansPage** | `/dashboard/plans` | Client (ClientAppLayout) | Workout accordion, Diet tab, preview banner, modals | Responsive tabs & list | Completed | Cleaned stray attributes, token styling |
| **ProgressTrackerPage** | `/dashboard/progress` | Client (ClientAppLayout) | Metrics & gallery tabs, SVG charts, check-in modal | Responsive charts | Completed | Greyscale SVG ramp, unified modals |
| **NutritionTrackerPage** | `/dashboard/nutrition` | Client (ClientAppLayout) | Date nav, ring, macro bars, water widget, add food | Stacked widgets on mobile | Completed | Greyscale ramp macros, clean tokens |
| **FoodAIPage** | `/dashboard/food-ai` | Client (ClientAppLayout) | Upload, scanning animation, results, history, free lock | Responsive layout | Completed | Cleaned duplicate keys, zone animations |
| **ChatListPage** | `/dashboard/chat` | Client (ClientAppLayout) | Conversation list, search, unread badges, empty | Full-screen on mobile | Completed | 2-view responsive pattern on mobile |
| **ChatWindowPage** | `/dashboard/chat/:id` | Client (ClientAppLayout) | Message thread, input bar, typing, attachments | Full-screen dvh on mobile | Completed | Black user bubble, glass other bubble |
| **AIAssistantPage** | `/dashboard/ai` | Client (ClientAppLayout) | Sidebar prompt history, stream response, input bar | dvh mobile layout | Completed | Lucide icons only (no emojis as UI chrome) |
| **MyCoachPage** | `/dashboard/coach` | Client (ClientAppLayout) | Coach card, actions, stats, sessions, rating modal | Stacked mobile | Completed | HeroComposition header, clean tokens |
| **GroupSessionPage** | `/dashboard/video/:sessionId` | Client (ClientAppLayout) | Lobby, participant grid, controls, chat side panel | dvh full screen | Completed | Dark glass takeover, no orange gradients |
| **SchedulePage** | `/dashboard/schedule` | Client (ClientAppLayout) | Calendar grid, slot picker, booking confirmation | Stacked mobile | Completed | Tokenized calendar controls |
| **CheckoutPage** | `/dashboard/subscription` | Client (ClientAppLayout) | Step 1 coach select, Step 2 pay, Razorpay modal | 2-step wizard | Completed | Razorpay theme #0B0B0C |
| **ClientSettingsPage** | `/dashboard/settings` | Client (ClientAppLayout) | Profile, notifications, security, preferences | 1-col mobile, tabs desktop | Completed | Fixed "Push Notifi cations" typo |
| **ClientProfilePage** | `/dashboard/profile` | Client (ClientAppLayout) | Avatar, stats, bio, edit form | Stacked mobile | Completed | Tokenized inputs & badge |
| **TrainerDashboardPage** | `/trainer/dashboard` | Trainer (DashboardLayout) | 4 stat tiles, upcoming sessions, unread modal | 2x2 grid to 1-col | Completed | DashboardLayout unified glass rail |
| **ClientListPage** | `/trainer/clients` | Trainer (DashboardLayout) | Search, client table, filter, empty state | Table → stacked cards <768 | Completed | Shared Table component |
| **ClientProgressDashboardPage** | `/trainer/analytics/:clientId` | Trainer (DashboardLayout) | Charts, metrics, workout history, diet compliance | Responsive grid | Completed | Greyscale charts |
| **WorkoutPlansPage** | `/trainer/workout-plans` | Trainer (DashboardLayout) | Plan list, search, create button, card grid | Responsive grid | Completed | Tokenized cards & actions |
| **DietPlansPage** | `/trainer/diet-plans` | Trainer (DashboardLayout) | Diet plan list, search, create button, card grid | Responsive grid | Completed | Tokenized cards & actions |
| **TrainerPlanBuilderPage** | `/trainer/plans/build/:id` | Trainer (DashboardLayout) | 3 tabs (workout, diet, targets), exercise builder | Responsive tabs & forms | Completed | Standardized Input & Select |
| **TrainerSchedulePage** | `/trainer/schedule` | Trainer (DashboardLayout) | Availability slot creator, calendar, bookings list | Responsive grid | Completed | Standardized controls |
| **EarningsPage** | `/trainer/earnings` | Trainer (DashboardLayout) | Locked state, withdraw modal, earnings bar chart, history | Responsive cards & chart | Completed | Greyscale bar chart, shared modal |
| **TrainerProfileEditPage** | `/trainer/profile` | Trainer (DashboardLayout) | Avatar, bio, specialties, pricing inputs, save | Multi-col to 1-col | Completed | Standardized inputs |
| **CertificatesPage** | `/trainer/certificates` | Trainer (DashboardLayout) | Certificate list, upload modal, verification status | Responsive cards | Completed | Tokenized status badges |
| **AdminDashboardPage** | `/admin` | Admin (DashboardLayout) | Stat tiles, revenue graph, recent transactions modal | Unified glass rail | Completed | Token re-skin, PageHeader, StatTile |
| **TrainerApprovalsPage** | `/admin/approvals` | Admin (DashboardLayout) | Pending trainer table, document viewer modal, approve/reject | Table → cards <768 | Completed | Shared Table, confirm dialog |
| **UserManagementPage** | `/admin/users` | Admin (DashboardLayout) | User table, role filter, side-out detail drawer, pagination | Table → cards <768 | Completed | Shared Table & Drawer |
| **ManagerManagementPage** | `/admin/managers` | Admin (DashboardLayout) | Manager table, create manager modal, permissions | Table → cards <768 | Completed | Shared Table & Modal |
| **PayoutManagementPage** | `/admin/payouts` | Admin (DashboardLayout) | Payout requests table, pay/reject modals, batch actions | Table → cards <768 | Completed | Shared Table & Modals |
| **RevenueReportsPage** | `/admin/revenue` | Admin (DashboardLayout) | Revenue filters, charts, breakdown table, export | Responsive charts & table | Completed | Greyscale data visualizations |
| **SubscriptionManagementPage**| `/admin/subscriptions` | Admin (DashboardLayout) | Subscriptions table, cancel/edit modal | Table → cards <768 | Completed | Shared Table, documented demo data |
| **AuditLogsPage** | `/admin/audit-logs` | Admin (DashboardLayout) | Filterable log stream, json viewer | Responsive list/table | Completed | Tokenized audit table |
| **ManagerDashboardPage** | `/manager/dashboard` | Manager (DashboardLayout) | Stat tiles, active trainer queue, notify modal | Responsive grid | Completed | Shared dashboard components |
| **ManagerApprovalsPage** | `/manager/approvals` | Manager (DashboardLayout) | Review queue, verification modal | Table → cards <768 | Completed | Shared Table & Modal |
| **ManagerReportsPage** | `/manager/reports` | Manager (DashboardLayout) | Incident reports table, detail side panel | Table → cards <768 | Completed | Shared Table & Side panel |
| **TrainerMonitorPage** | `/manager/monitor` | Manager (DashboardLayout) | Live sessions table, monitor modal | Table → cards <768 | Completed | Shared Table & Modal |
| **GlobalCallListener & Modal** | Global | Global Overlay | Incoming call banner, ring animation, accept/decline | Centered modal & toast | Completed | Greyscale chrome + safe call colors |
| **VideoCallModal** | Global | Video Call | Full screen video overlay, mute/camera/hangup controls | dvh takeover | Completed | Dark glass takeover |
| **Unrouted Pages & Sections** | Internal | Unrouted components | TransformPage, ProgressPage, ClientRegisterPage, FeaturesSection, TrainersSection, FreeDietSection | Responsive | Completed | Fixed quotes, aligned to monochrome tokens |

---

## Layouts & Navigation Checklist
- [x] **MainLayout**: Navbar transparent over hero → glass blur on scroll; editorial links with `+` separators; oversized FITFORGE wordmark footer; handles `isHome` and `landingSlideChange`.
- [x] **AuthLayout**: Centered frosted-glass card on seamless grey gradient canvas; wordmark + "CONNECT · TRAIN · TRANSFORM" meta line; accessible error announcements.
- [x] **ClientAppLayout**: Top editorial nav (Home + Today + Plan + Coach + Nutrition + Food AI + Progress); profile dropdown; mobile top bar + mobile 5-item bottom glass nav with "More" drawer; floating AI robot FAB at bottom-right (z-110).
- [x] **DashboardLayout (Trainer, Coach, Admin, Manager)**: Unified collapsible glass rail (72px collapsed / 248px expanded); top bar with notifications & profile; mobile bottom tab bar (max 5 items + "More" sheet).
- [x] **Full-Screen Takeovers**: GroupSessionPage & VideoSessionPage with dark glass over near-black canvas, functional call action buttons (accept green / decline red), no orange gradients.

---

## Component System Checklist
- [x] **Design Tokens (`src/styles/tokens.css`)**: Mid-grey studio canvas, dense variant, ink scale, 3 glass levels, text-safe status, 8-pt space scale, z-index scale.
- [x] **Tailwind Config Extension**: Map tokens to Tailwind utilities.
- [x] **Typography**: Self-hosted Inter Tight (400/500/600/700 woff2) + Syne display numerals & wordmark. Removed Bebas Neue and font-mono usages from UI chrome.
- [x] **Button**: Unified variants: Primary Black Pill, Secondary Glass Pill, Ghost/Tertiary, Danger Outline.
- [x] **Card**: Glass L1 / L2 tiles with subtle 1px border.
- [x] **Modal**: Glass L3 modal on desktop, bottom sheet on mobile (<768px), focus trap & Esc support.
- [x] **Input / Select / Textarea / PasswordInput / OtpInput / FileDrop**: 52px height, 16px radius, eyebrow label above, 16px text size (no iOS zoom), error states with aria-describedby.
- [x] **Table**: Eyebrow header, 56px rows, sticky header, hover, automatic stacked cards below 768px.
- [x] **EmptyState**: Icon chip, bold headline, single description line, primary CTA.
- [x] **Editorial Primitives**:
  - `EditorialHeadline` (tight heavy grotesk, letter-spacing -0.04em, line-height 0.9, behind-subject mode)
  - `LabelStack` & `LabelBox` (`box-decoration-break: clone`, white rectangle with black text)
  - `PlusChip` & `CombinedTags` (black circle with white `+`)
  - `MetaCorner` & `Counter` (tiny regular text top corners "01 / 06")
  - `HeroComposition` (canvas + headline + cutout/athlete + labels + meta)
  - `StatTile`, `MacroTile`, `Ring`, `ProgressBar`, `SegmentedControl`, `Tabs`, `Accordion`, `StatusPill`.
- [x] **Toast System**: Single unified black pill toast system (Toast.jsx + ToastContext) intercepting `window.alert`.
