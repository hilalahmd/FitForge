# FitForge frontend audit: component contract, undefined CSS, missing assets, a11y smells

Scope: `frontend/src` (97 source files, ~29.5k lines) plus `frontend/index.html`, `tailwind.config.js`, `public/`. Read-only static audit; the app was not run. All `file:line` references are relative to `frontend/src/` unless they start with another folder.

Method notes:
- Part 1: every shared component was read in full; call sites were extracted with a script that resolves each file's imports and captures the full (multi-line) JSX opening tag of every imported component (455 call sites), then compared against the destructured props.
- Part 2: every class-like token in every string/template literal in `src/` (2,628 distinct tokens) was compiled through the project's own installed Tailwind 3.4 with the real `tailwind.config.js`; a class counts as defined only if Tailwind emitted a rule for it or `src/index.css` / `src/styles/tokens.css` declares it. No Tailwind plugins are installed (`plugins: []`; no `tailwindcss-animate`, no scrollbar plugin in package.json).
- Parts 3-4: scripted scans, then spot-verified by reading the cited lines. Heuristic lists (icon-only buttons, unlabeled inputs) may contain a small number of false positives and are marked as such.

## Summary counts

| Part | Finding | Count |
|---|---|---|
| 1 | Shared-component call sites checked | 446 |
| 1 | Call sites with ignored/wrong props that change what the user sees | 142 |
| 1 | Call sites with minor/cosmetic mismatch | 22 |
| 1 | Components where **every** call site is wrong | PageHeader (29/29), StatTile (35/35), StatusPill (10/10), FileDrop (2/2), EditorialHeadline (6/6), Accordion, LabelStack, HeroComposition |
| 2 | Undefined class names in use | 62 distinct, 535 uses |
| 3 | Missing static assets referenced | 3 distinct paths (5 references) |
| 3 | Source files never imported | 5 components + 6 files in src/assets |
| 3 | Exported components never used | 9 (+ `useTheme`) |
| 3 | Buttons with no handler | 6 |
| 4 | Text under 12px | 384 occurrences (8px: 1, 9px: 34, 10px: 224, 11px: 125) |
| 4 | Icon-only buttons with no accessible name | 11 (+4 with `title` only) |
| 4 | Form controls with no bound label | 86 raw + 15 shared-component |
| 4 | Hover-only disclosure | 3 real (6 matches) |


## Part 1 - Component contract

### 1.1 Accepted props and call-site health

Shared components live in `shared/components/*.jsx`, layouts in `shared/layouts/*`. "Mismatch" = props that are ignored or wrong and alter output; "minor" = cosmetic or accidental-pass.

| Component | Accepted props (exact) | Call sites | OK | Mismatch | Minor |
|---|---|---|---|---|---|
| Button | variant(primary\|secondary\|ghost\|tertiary\|danger\|glass), size(xs\|sm\|md\|lg\|xl), loading, disabled, onClick, children, fullWidth, type, className, ...rest -> `<button>` | 112 | 112 | 0 | 0 |
| Card | children, className, padding(none\|xs\|sm\|md\|lg\|xl), variant(l1\|l2\|l3\|dark\|dense\|flat), hover, as, ...rest -> root | 33 | 5 | 16 | 12 |
| Modal | isOpen, onClose, title, subtitle, children, size(sm\|md\|lg\|xl\|full), className. No rest spread, no footer slot | 27 | 27 | 0 | 0 |
| Table | columns[{key,header,render(row,i),className,headerClassName}], data, loading, emptyMessage, emptyTitle, onRowClick, className | 13 | 13 | 0 | 0 |
| EmptyState | icon, title, description, actionLabel, onAction, actionHref, children, className | 9 | 9 | 0 | 0 |
| Toast | message, type(success\|error\|warning\|info), duration, onClose | 1 | 1 | 0 | 0 |
| Skeleton | className, rounded (no style / rest) | 3 | 3 | 0 | 0 |
| SkeletonCard | lines, className | 4 | 4 | 0 | 0 |
| SkeletonStat | className | 4 | 4 | 0 | 0 |
| SkeletonAvatar | size, className | 0 (unused) | 0 | 0 | 0 |
| SkeletonTable | rows, cols, className | 0 (unused) | 0 | 0 | 0 |
| Avatar | src, name, size(xs\|sm\|md\|lg\|xl), className | 0 (unused) | 0 | 0 | 0 |
| Badge | label, variant(default\|active\|success\|warning\|danger\|outline\|inactive\|glass), children, className | 0 (unused) | 0 | 0 | 0 |
| AdaptiveText | children, className, as, maskSrc, style, ...rest -> root | 0 (unused) | 0 | 0 | 0 |
| ScrollReveal | children, className, direction, delay, duration | 0 (unused) | 0 | 0 | 0 |
| ErrorBoundary | children | 2 | 2 | 0 | 0 |
| Footer | (none) | 1 | 1 | 0 | 0 |
| GlobalLoader | (none) | 2 | 2 | 0 | 0 |
| GlobalCallListener | (none) | 1 | 1 | 0 | 0 |
| Navbar | (none) | 2 | 2 | 0 | 0 |
| NotificationDropdown | theme (destructured, never used) | 1 | 1 | 0 | 0 |
| ProtectedRoute | allowedRoles[] | 4 | 4 | 0 | 0 |
| RecruiterGuideModal | (none; returns null) | 0 (unused) | 0 | 0 | 0 |
| VideoCallModal | callData, onClose | 1 | 1 | 0 | 0 |
| EditorialHeadline | children, size(xl\|lg\|md\|sm), as, behindSubject, className, ...rest -> heading | 6 | 0 | 6 | 0 |
| LabelBox | children, className, ...rest -> `<span>` (no `text` prop) | 31 | 8 | 23 | 0 |
| LabelStack | items[], className | 1 | 0 | 1 | 0 |
| PlusChip | className | 7 | 7 | 0 | 0 |
| CombinedTags | tags[], className | 0 (unused) | 0 | 0 | 0 |
| MetaCorner | label(default "FITFORGE"), current, total, className | 22 | 4 | 18 | 0 |
| Caption | children, className | 0 (unused) | 0 | 0 | 0 |
| PageHeader | eyebrow, title, labelBoxText, action, meta, className | 29 | 0 | 29 | 0 |
| StatTile | label, value, unit, subtext, icon, className | 35 | 0 | 35 | 0 |
| MacroTile | name, current, target, unit, className | 0 (unused) | 0 | 0 | 0 |
| Ring | percent, size, strokeWidth, label, value, className | 0 (unused) | 0 | 0 | 0 |
| ProgressBar | percent, label, showValue, className | 1 | 1 | 0 | 0 |
| SegmentedControl | options[], value, onChange, className | 0 (unused) | 0 | 0 | 0 |
| Accordion | items[{title,content}], className (no children/title/defaultOpen) | 1 | 0 | 1 | 0 |
| StatusPill | status(active\|success\|pending\|warning\|danger\|rejected\|suspended\|inactive), text, className | 10 | 0 | 10 | 0 |
| ChatBubble | isUser, text, time, senderName, className | 0 (unused) | 0 | 0 | 0 |
| HeroComposition | headline, labelBoxes[], metaLeft, metaRight, athleteSrc, athleteAlt, children, className | 1 | 0 | 1 | 0 |
| Input | label, error, helperText, icon, rightElement, type, className(wrapper), inputClassName, id, disabled, required, ...rest -> `<input>` (forwardRef) | 44 | 37 | 0 | 7 |
| PasswordInput | label, error, className, ...rest -> Input | 10 | 10 | 0 | 0 |
| Select | label, error, children, options[{value,label}\|string], className(wrapper), selectClassName, id, disabled, required, ...rest -> `<select>` | 8 | 5 | 0 | 3 |
| Textarea | label, error, helperText, rows, className(wrapper), textareaClassName, id, disabled, required, ...rest -> `<textarea>` | 4 | 4 | 0 | 0 |
| OtpInput | length, value(string), onChange(string), error, className | 3 | 3 | 0 | 0 |
| FileDrop | label, accept, onFileSelect(file), fileName, error, className, helperText (single file; no multiple/onChange/hint) | 2 | 0 | 2 | 0 |
| PasswordStrengthBar | password | 1 | 1 | 0 | 0 |
| AuthLayout | (none; Outlet) | 1 | 1 | 0 | 0 |
| ClientAppLayout | (none; Outlet) | 1 | 1 | 0 | 0 |
| DashboardLayout | (none; Outlet) | 3 | 3 | 0 | 0 |
| MainLayout | (none; Outlet) | 1 | 1 | 0 | 0 |
| AuthProvider | children | 1 | 1 | 0 | 0 |
| ThemeProvider | children | 1 | 1 | 0 | 0 |
| ToastProvider | children | 1 | 1 | 0 | 0 |
| SocketProvider | children | 1 | 1 | 0 | 0 |

Notes on the table:
- Button (112 sites), Modal (27), Table (13), EmptyState (9), OtpInput (3), PasswordInput (10), Textarea (4), Skeleton* (11), ProgressBar (1), Toast (1), PlusChip (7): all props passed are accepted. All 13 Table `columns` arrays use the `header`/`render`(/`key`) shape the component reads.
- Input: 44 sites, all props valid; 7 pass `className="h-11"` to the wrapper (minor) and 12 have no `label` (Part 4).
- Only Button, Card, EditorialHeadline, LabelBox, AdaptiveText, Input, PasswordInput, Select, Textarea spread `...rest` to a DOM node. Everything else drops unknown props silently, which is why the mismatches below produce no console warning.

### 1.2 Mismatching call sites (one row each)

| Component | Call site | Props passed that are ignored / wrong | Visible effect |
|---|---|---|---|
| StatusPill | features/admin/pages/ManagerManagementPage.jsx:156 | `label` and `variant` passed; component accepts `status` and `text` | **Always renders the text "active" in green** (status defaults to 'active', text undefined) regardless of real status. Suspended/pending/rejected/expired rows all look active. |
| StatusPill | features/admin/pages/PayoutManagementPage.jsx:100 | `label` and `variant` passed; component accepts `status` and `text` | **Always renders the text "active" in green** (status defaults to 'active', text undefined) regardless of real status. Suspended/pending/rejected/expired rows all look active. |
| StatusPill | features/admin/pages/SubscriptionManagementPage.jsx:59 | `label` and `variant` passed; component accepts `status` and `text` | **Always renders the text "active" in green** (status defaults to 'active', text undefined) regardless of real status. Suspended/pending/rejected/expired rows all look active. |
| StatusPill | features/admin/pages/TrainerApprovalsPage.jsx:137 | `label` and `variant` passed; component accepts `status` and `text` | **Always renders the text "active" in green** (status defaults to 'active', text undefined) regardless of real status. Suspended/pending/rejected/expired rows all look active. |
| StatusPill | features/admin/pages/UserManagementPage.jsx:236 | `label` and `variant` passed; component accepts `status` and `text` | **Always renders the text "active" in green** (status defaults to 'active', text undefined) regardless of real status. Suspended/pending/rejected/expired rows all look active. |
| StatusPill | features/admin/pages/UserManagementPage.jsx:97 | `label` and `variant` passed; component accepts `status` and `text` | **Always renders the text "active" in green** (status defaults to 'active', text undefined) regardless of real status. Suspended/pending/rejected/expired rows all look active. |
| StatusPill | features/manager/pages/ManagerApprovalsPage.jsx:89 | `label` and `variant` passed; component accepts `status` and `text` | **Always renders the text "active" in green** (status defaults to 'active', text undefined) regardless of real status. Suspended/pending/rejected/expired rows all look active. |
| StatusPill | features/manager/pages/ManagerReportsPage.jsx:162 | `label` and `variant` passed; component accepts `status` and `text` | **Always renders the text "active" in green** (status defaults to 'active', text undefined) regardless of real status. Suspended/pending/rejected/expired rows all look active. |
| StatusPill | features/manager/pages/ManagerReportsPage.jsx:93 | `label` and `variant` passed; component accepts `status` and `text` | **Always renders the text "active" in green** (status defaults to 'active', text undefined) regardless of real status. Suspended/pending/rejected/expired rows all look active. |
| StatusPill | features/manager/pages/TrainerMonitorPage.jsx:90 | `label` and `variant` passed; component accepts `status` and `text` | **Always renders the text "active" in green** (status defaults to 'active', text undefined) regardless of real status. Suspended/pending/rejected/expired rows all look active. |
| FileDrop | features/auth/pages/TrainerRegisterPage.jsx:530 | `onChange` (expects DOM event) passed instead of `onFileSelect(file)`; `hint` (component: `helperText`), `multiple` not accepted; `fileName` never passed | **Upload is dead**: picking/dropping a file calls nothing, `files` state stays [], form submits with zero certification documents and the zone never shows a selected file. Single-file only even if wired. |
| FileDrop | features/auth/pages/TrainerResubmitPage.jsx:152 | `onChange` (expects DOM event) passed instead of `onFileSelect(file)`; `hint` (component: `helperText`), `multiple` not accepted; `fileName` never passed | **Upload is dead**: picking/dropping a file calls nothing, `files` state stays [], form submits with zero certification documents and the zone never shows a selected file. Single-file only even if wired. |
| Accordion | features/client/pages/SubscriptionPlansPage.jsx:72 | `title`, `defaultOpen`, children passed; `items` never passed | Each FAQ renders an **empty rounded glass box** (items=[] maps nothing). Question and answer text never render; 1 empty box per FAQ entry. |
| HeroComposition | App.jsx:94 | `headlineSize`, `labels` (array; component wants `labelBoxes`), `caption`, `imageSrc` (component wants `athleteSrc`) all ignored | 404 page: no label boxes, no caption; image falls back to default `/images/hero/hero-full-bleed-athlete.jpg` which **does not exist** -> broken image icon/alt text "Athlete". Passed `/images/hero/hero-runner.png` also missing. |
| LabelStack | features/client/pages/TransformPreviewPage.jsx:254 | `labels` passed; component reads `items` | Returns `null` — both label lines missing from the hero. |
| LabelBox | features/admin/pages/AdminDashboardPage.jsx:143 | `text="FISCAL OVERVIEW"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/auth/pages/AdminLoginPage.jsx:54 | `text="RESTRICTED CLEARANCE"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/auth/pages/EmailVerifyPage.jsx:78 | `text="EMAIL CONFIRMATION"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/auth/pages/ForgotPasswordPage.jsx:92 | `text="PASSWORD RESET"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/auth/pages/LoginPage.jsx:106 | `text="1-ON-1 LIVE PROTOCOL"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/auth/pages/LoginPage.jsx:107 | `text="AI NUTRITION"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/auth/pages/RegisterPage.jsx:254 | `text="TAILORED ONBOARDING"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/auth/pages/RegisterPage.jsx:255 | `text="VERIFIED RESULTS"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/auth/pages/ResetPasswordPage.jsx:86 | `text="NEW ACCESS KEY"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/auth/pages/TrainerLoginPage.jsx:84 | `text="ATHLETE ROSTER MANAGEMENT"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/auth/pages/TrainerLoginPage.jsx:85 | `text="DYNAMIC PROGRAMMING"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/auth/pages/TrainerRegisterPage.jsx:239 | `text="HIGH-PERFORMANCE CLIENTELE"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/auth/pages/TrainerRegisterPage.jsx:240 | `text="GUARANTEED MONTHLY RETENTION"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/auth/pages/TrainerResubmitPage.jsx:108 | `text="STATUS: PENDING RE-EVALUATION"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/client/pages/NutritionTrackerPage.jsx:367 | `text="MACRO ARCHITECTURE"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/client/pages/SubscriptionPlansPage.jsx:60 | `text="KNOWLEDGE BASE"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/client/pages/TransformPreviewPage.jsx:452 | `text="PROJECTED OUTCOMES"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/manager/pages/ManagerLoginPage.jsx:53 | `text="OPERATIONS DISPATCH"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/trainer/pages/TrainerListingPage.jsx:113 | `text="ELITE ATHLETES"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/trainer/pages/TrainerListingPage.jsx:114 | `text="TAILORED NUTRITION & WORKOUTS"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/trainer/pages/TrainerListingPage.jsx:115 | `text="DAILY ACCOUNTABILITY"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/trainer/pages/TrainerPublicProfilePage.jsx:174 | `text="COACH BIO"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| LabelBox | features/trainer/pages/TrainerPublicProfilePage.jsx:269 | `text="MOST POPULAR"` passed, no children; component renders only `children` | Renders an **empty white pill** (padding only); `text` leaks to the DOM as an unknown attribute. Label copy invisible. |
| MetaCorner | features/auth/pages/AdminLoginPage.jsx:44 | `leftText`/`rightText` passed; component accepts `label`, `current`, `total` | Left always reads default **"FITFORGE"**; right side empty. Intended copy (ROOT ACCESS) never shown. |
| MetaCorner | features/auth/pages/LoginPage.jsx:96 | `leftText`/`rightText` passed; component accepts `label`, `current`, `total` | Left always reads default **"FITFORGE"**; right side empty. Intended copy (ATHLETE AUTHENTICATION) never shown. |
| MetaCorner | features/auth/pages/RegisterPage.jsx:244 | `leftText`/`rightText` passed; component accepts `label`, `current`, `total` | Left always reads default **"FITFORGE"**; right side empty. Intended copy (REGISTRATION PROTOCOL) never shown. |
| MetaCorner | features/auth/pages/TrainerLoginPage.jsx:74 | `leftText`/`rightText` passed; component accepts `label`, `current`, `total` | Left always reads default **"FITFORGE"**; right side empty. Intended copy (COACHING PORTAL) never shown. |
| MetaCorner | features/auth/pages/TrainerRegisterPage.jsx:229 | `leftText`/`rightText` passed; component accepts `label`, `current`, `total` | Left always reads default **"FITFORGE"**; right side empty. Intended copy (COACH ONBOARDING) never shown. |
| MetaCorner | features/auth/pages/TrainerResubmitPage.jsx:99 | `leftText`/`rightText` passed; component accepts `label`, `current`, `total` | Left always reads default **"FITFORGE"**; right side empty. Intended copy (ADMISSIONS REVIEW) never shown. |
| MetaCorner | features/client/pages/ClientProfilePage.jsx:146 | `section`/`counter` passed; component accepts `label`, `current`, `total` | Renders only **"FITFORGE"**; section/counter text never shown. |
| MetaCorner | features/client/pages/ClientSettingsPage.jsx:72 | `section`/`counter` passed; component accepts `label`, `current`, `total` | Renders only **"FITFORGE"**; section/counter text never shown. |
| MetaCorner | features/client/pages/FoodAIPage.jsx:175 | `section`/`counter` passed; component accepts `label`, `current`, `total` | Renders only **"FITFORGE"**; section/counter text never shown. |
| MetaCorner | features/client/pages/MyCoachPage.jsx:224 | `section`/`counter` passed; component accepts `label`, `current`, `total` | Renders only **"FITFORGE"**; section/counter text never shown. |
| MetaCorner | features/client/pages/SubscriptionPlansPage.jsx:47 | `leftText`/`rightText` passed; component accepts `label`, `current`, `total` | Left always reads default **"FITFORGE"**; right side empty. Intended copy (SUBSCRIPTION ARCHITECTURE) never shown. |
| MetaCorner | features/client/pages/TransformPreviewPage.jsx:246 | `leftText`/`rightText` passed; component accepts `label`, `current`, `total` | Left always reads default **"FITFORGE"**; right side empty. Intended copy (AI PHYSIQUE LAB) never shown. |
| MetaCorner | features/manager/pages/ManagerLoginPage.jsx:43 | `leftText`/`rightText` passed; component accepts `label`, `current`, `total` | Left always reads default **"FITFORGE"**; right side empty. Intended copy (OPERATIONS) never shown. |
| MetaCorner | features/trainer/pages/CertificatesPage.jsx:51 | `section`/`counter` passed; component accepts `label`, `current`, `total` | Renders only **"FITFORGE"**; section/counter text never shown. |
| MetaCorner | features/trainer/pages/TrainerDashboardPage.jsx:82 | `section`/`counter` passed; component accepts `label`, `current`, `total` | Renders only **"FITFORGE"**; section/counter text never shown. |
| MetaCorner | features/trainer/pages/TrainerListingPage.jsx:103 | `leftText`/`rightText` passed; component accepts `label`, `current`, `total` | Left always reads default **"FITFORGE"**; right side empty. Intended copy (COACH ROSTER) never shown. |
| MetaCorner | features/trainer/pages/TrainerProfileEditPage.jsx:109 | `section`/`counter` passed; component accepts `label`, `current`, `total` | Renders only **"FITFORGE"**; section/counter text never shown. |
| MetaCorner | features/trainer/pages/TrainerPublicProfilePage.jsx:100 | `leftText`/`rightText` passed; component accepts `label`, `current`, `total` | Left always reads default **"FITFORGE"**; right side empty. Intended copy (PROFILE VERIFIED) never shown. |
| PageHeader | features/admin/pages/AdminDashboardPage.jsx:93 | `subtitle` not accepted (props: eyebrow,title,labelBoxText,action,meta,className) | Page description line silently dropped. |
| PageHeader | features/admin/pages/AuditLogsPage.jsx:81 | `subtitle` not accepted (props: eyebrow,title,labelBoxText,action,meta,className) | Page description line silently dropped. |
| PageHeader | features/admin/pages/ManagerManagementPage.jsx:195 | `subtitle` not accepted (props: eyebrow,title,labelBoxText,action,meta,className) | Page description line silently dropped. |
| PageHeader | features/admin/pages/PayoutManagementPage.jsx:150 | `subtitle` not accepted (props: eyebrow,title,labelBoxText,action,meta,className) | Page description line silently dropped. |
| PageHeader | features/admin/pages/RevenueReportsPage.jsx:67 | `subtitle` not accepted (props: eyebrow,title,labelBoxText,action,meta,className) | Page description line silently dropped. |
| PageHeader | features/admin/pages/SubscriptionManagementPage.jsx:66 | `subtitle` not accepted (props: eyebrow,title,labelBoxText,action,meta,className) | Page description line silently dropped. |
| PageHeader | features/admin/pages/TrainerApprovalsPage.jsx:193 | `subtitle` not accepted (props: eyebrow,title,labelBoxText,action,meta,className) | Page description line silently dropped. |
| PageHeader | features/admin/pages/UserManagementPage.jsx:135 | `subtitle` not accepted (props: eyebrow,title,labelBoxText,action,meta,className) | Page description line silently dropped. |
| PageHeader | features/client/pages/CheckoutPage.jsx:242 | `callout` not accepted (closest: `labelBoxText`) | Callout line silently dropped. |
| PageHeader | features/client/pages/CheckoutPage.jsx:366 | `callout` not accepted (closest: `labelBoxText`) | Callout line silently dropped. |
| PageHeader | features/client/pages/ClientProfilePage.jsx:142 | `callout` not accepted (closest: `labelBoxText`) | Callout line silently dropped. |
| PageHeader | features/client/pages/ClientSettingsPage.jsx:68 | `callout` not accepted (closest: `labelBoxText`) | Callout line silently dropped. |
| PageHeader | features/client/pages/FoodAIPage.jsx:169 | `callout` not accepted (closest: `labelBoxText`) | Callout line silently dropped. |
| PageHeader | features/client/pages/MyCoachPage.jsx:219 | `callout` not accepted (closest: `labelBoxText`) | Callout line silently dropped. |
| PageHeader | features/client/pages/SchedulePage.jsx:195 | `callout` not accepted (closest: `labelBoxText`) | Callout line silently dropped. |
| PageHeader | features/manager/pages/ManagerApprovalsPage.jsx:145 | `subtitle` not accepted (props: eyebrow,title,labelBoxText,action,meta,className) | Page description line silently dropped. |
| PageHeader | features/manager/pages/ManagerDashboardPage.jsx:82 | `subtitle` not accepted (props: eyebrow,title,labelBoxText,action,meta,className) | Page description line silently dropped. |
| PageHeader | features/manager/pages/ManagerReportsPage.jsx:133 | `subtitle` not accepted (props: eyebrow,title,labelBoxText,action,meta,className) | Page description line silently dropped. |
| PageHeader | features/manager/pages/TrainerMonitorPage.jsx:110 | `subtitle` not accepted (props: eyebrow,title,labelBoxText,action,meta,className) | Page description line silently dropped. |
| PageHeader | features/trainer/pages/CertificatesPage.jsx:47 | `callout` not accepted (closest: `labelBoxText`) | Callout line silently dropped. |
| PageHeader | features/trainer/pages/ClientListPage.jsx:116 | `callout` not accepted (closest: `labelBoxText`) | Callout line silently dropped. |
| PageHeader | features/trainer/pages/ClientProgressDashboardPage.jsx:127 | `callout` not accepted (closest: `labelBoxText`) | Callout line silently dropped. |
| PageHeader | features/trainer/pages/DietPlansPage.jsx:79 | `callout` not accepted (closest: `labelBoxText`) | Callout line silently dropped. |
| PageHeader | features/trainer/pages/EarningsPage.jsx:268 | `callout` not accepted (closest: `labelBoxText`) | Callout line silently dropped. |
| PageHeader | features/trainer/pages/TrainerDashboardPage.jsx:78 | `callout` not accepted (closest: `labelBoxText`) | Callout line silently dropped. |
| PageHeader | features/trainer/pages/TrainerPlanBuilderPage.jsx:246 | `callout` not accepted (closest: `labelBoxText`) | Callout line silently dropped. |
| PageHeader | features/trainer/pages/TrainerProfileEditPage.jsx:105 | `callout` not accepted (closest: `labelBoxText`) | Callout line silently dropped. |
| PageHeader | features/trainer/pages/TrainerSchedulePage.jsx:222 | `callout` not accepted (closest: `labelBoxText`) | Callout line silently dropped. |
| PageHeader | features/trainer/pages/WorkoutPlansPage.jsx:79 | `callout` not accepted (closest: `labelBoxText`) | Callout line silently dropped. |
| StatTile | features/admin/pages/AdminDashboardPage.jsx:110 | `meta` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/admin/pages/AdminDashboardPage.jsx:115 | `meta` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/admin/pages/AdminDashboardPage.jsx:120 | `meta` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/admin/pages/AdminDashboardPage.jsx:125 | `meta` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/admin/pages/PayoutManagementPage.jsx:157 | `meta` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/admin/pages/PayoutManagementPage.jsx:162 | `meta` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/admin/pages/RevenueReportsPage.jsx:82 | `meta` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/admin/pages/RevenueReportsPage.jsx:87 | `meta` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/admin/pages/RevenueReportsPage.jsx:92 | `meta` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/admin/pages/RevenueReportsPage.jsx:97 | `meta` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/admin/pages/SubscriptionManagementPage.jsx:73 | `meta` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/admin/pages/SubscriptionManagementPage.jsx:78 | `meta` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/admin/pages/SubscriptionManagementPage.jsx:83 | `meta` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/client/pages/MyCoachPage.jsx:383 | `sublabel` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/client/pages/MyCoachPage.jsx:388 | `sublabel` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/client/pages/MyCoachPage.jsx:393 | `sublabel` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/client/pages/TransformPreviewPage.jsx:535 | `sub` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/client/pages/TransformPreviewPage.jsx:536 | `sub` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/client/pages/TransformPreviewPage.jsx:537 | `sub` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/client/pages/TransformPreviewPage.jsx:538 | `sub` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/manager/pages/ManagerDashboardPage.jsx:100 | `meta` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/manager/pages/ManagerDashboardPage.jsx:105 | `meta` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/manager/pages/ManagerDashboardPage.jsx:90 | `meta` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/manager/pages/ManagerDashboardPage.jsx:95 | `meta` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/trainer/pages/ClientProgressDashboardPage.jsx:136 | `sublabel` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/trainer/pages/ClientProgressDashboardPage.jsx:141 | `sublabel` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/trainer/pages/ClientProgressDashboardPage.jsx:146 | `sublabel` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/trainer/pages/EarningsPage.jsx:292 | `sublabel` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/trainer/pages/EarningsPage.jsx:297 | `sublabel` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/trainer/pages/EarningsPage.jsx:302 | `sublabel` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/trainer/pages/TrainerDashboardPage.jsx:93 | `sublabel` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/trainer/pages/TrainerPublicProfilePage.jsx:162 | `sub` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/trainer/pages/TrainerPublicProfilePage.jsx:163 | `sub` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/trainer/pages/TrainerPublicProfilePage.jsx:164 | `sub` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| StatTile | features/trainer/pages/TrainerPublicProfilePage.jsx:165 | `sub` not accepted (component uses `subtext`; also `unit`, `icon`) | Secondary line under the number never renders; tile shows label + value only. |
| EditorialHeadline | features/auth/pages/LoginPage.jsx:100 | `size="display-l"` is not a key of sizes (xl/lg/md/sm) | Falls back to `xl` = clamp(2.75rem,7vw,7rem), far larger than the intended display-l token. |
| EditorialHeadline | features/auth/pages/RegisterPage.jsx:248 | `size="display-l"` is not a key of sizes (xl/lg/md/sm) | Falls back to `xl` = clamp(2.75rem,7vw,7rem), far larger than the intended display-l token. |
| EditorialHeadline | features/auth/pages/TrainerLoginPage.jsx:78 | `size="display-l"` is not a key of sizes (xl/lg/md/sm) | Falls back to `xl` = clamp(2.75rem,7vw,7rem), far larger than the intended display-l token. |
| EditorialHeadline | features/auth/pages/TrainerRegisterPage.jsx:233 | `size="display-l"` is not a key of sizes (xl/lg/md/sm) | Falls back to `xl` = clamp(2.75rem,7vw,7rem), far larger than the intended display-l token. |
| EditorialHeadline | features/client/pages/TransformPreviewPage.jsx:249 | `size="display-l"` is not a key of sizes (xl/lg/md/sm); `align="center"` is not a prop, leaks to DOM via ...props | Falls back to `xl` = clamp(2.75rem,7vw,7rem), far larger than the intended display-l token; `align` becomes a deprecated HTML attribute on the heading (centres only by legacy browser behaviour). |
| EditorialHeadline | features/trainer/pages/TrainerListingPage.jsx:107 | `size="display-xl"` is not a key of sizes (xl/lg/md/sm); `align="center"` is not a prop, leaks to DOM via ...props | Falls back to `xl` = clamp(2.75rem,7vw,7rem), far larger than the intended display-xl token; `align` becomes a deprecated HTML attribute on the heading (centres only by legacy browser behaviour). |
| Card | features/auth/pages/AdminLoginPage.jsx:48 | `variant="glass-l3"` not a key (l1/l2/l3/dark/dense/flat); padding via `className` instead of `padding` prop | falls back to `l2` (70% white, 8px blur, 24px radius) instead of l3 (90% white, 16px blur, 28px radius); `sm:p-10` loses to built-in `sm:p-6` -> wrong padding; `shadow-2xl` loses to built-in `shadow-card`. |
| Card | features/auth/pages/LoginPage.jsx:139 | `variant="glass-l3"` not a key (l1/l2/l3/dark/dense/flat); padding via `className` instead of `padding` prop | falls back to `l2` (70% white, 8px blur, 24px radius) instead of l3 (90% white, 16px blur, 28px radius); `sm:p-10` loses to built-in `sm:p-6` -> wrong padding. |
| Card | features/auth/pages/RegisterPage.jsx:192 | `variant="glass-l3"` not a key (l1/l2/l3/dark/dense/flat); padding via `className` instead of `padding` prop | falls back to `l2` (70% white, 8px blur, 24px radius) instead of l3 (90% white, 16px blur, 28px radius); `sm:p-12` loses to built-in `sm:p-6` -> wrong padding; `shadow-2xl` loses to built-in `shadow-card`. |
| Card | features/auth/pages/RegisterPage.jsx:277 | `variant="glass-l3"` not a key (l1/l2/l3/dark/dense/flat); padding via `className` instead of `padding` prop | falls back to `l2` (70% white, 8px blur, 24px radius) instead of l3 (90% white, 16px blur, 28px radius); `sm:p-10` loses to built-in `sm:p-6` -> wrong padding; `shadow-2xl` loses to built-in `shadow-card`. |
| Card | features/auth/pages/TrainerLoginPage.jsx:116 | `variant="glass-l3"` not a key (l1/l2/l3/dark/dense/flat); padding via `className` instead of `padding` prop | falls back to `l2` (70% white, 8px blur, 24px radius) instead of l3 (90% white, 16px blur, 28px radius); `sm:p-10` loses to built-in `sm:p-6` -> wrong padding; `shadow-2xl` loses to built-in `shadow-card`. |
| Card | features/auth/pages/TrainerRegisterPage.jsx:178 | `variant="glass-l3"` not a key (l1/l2/l3/dark/dense/flat); padding via `className` instead of `padding` prop | falls back to `l2` (70% white, 8px blur, 24px radius) instead of l3 (90% white, 16px blur, 28px radius); `sm:p-12` loses to built-in `sm:p-6` -> wrong padding; `shadow-2xl` loses to built-in `shadow-card`. |
| Card | features/auth/pages/TrainerRegisterPage.jsx:271 | `variant="glass-l3"` not a key (l1/l2/l3/dark/dense/flat); padding via `className` instead of `padding` prop | falls back to `l2` (70% white, 8px blur, 24px radius) instead of l3 (90% white, 16px blur, 28px radius); `sm:p-10` loses to built-in `sm:p-6` -> wrong padding; `shadow-2xl` loses to built-in `shadow-card`. |
| Card | features/auth/pages/TrainerResubmitPage.jsx:102 | `variant="glass-l3"` not a key (l1/l2/l3/dark/dense/flat); padding via `className` instead of `padding` prop | falls back to `l2` (70% white, 8px blur, 24px radius) instead of l3 (90% white, 16px blur, 28px radius); `sm:p-10` loses to built-in `sm:p-6` -> wrong padding; `shadow-2xl` loses to built-in `shadow-card`. |
| Card | features/auth/pages/TrainerResubmitPage.jsx:67 | `variant="glass-l3"` not a key (l1/l2/l3/dark/dense/flat); padding via `className` instead of `padding` prop | falls back to `l2` (70% white, 8px blur, 24px radius) instead of l3 (90% white, 16px blur, 28px radius); `sm:p-12` loses to built-in `sm:p-6` -> wrong padding; `shadow-2xl` loses to built-in `shadow-card`. |
| Card | features/client/pages/ClientDashboardPage.jsx:500 | `variant="glass-l2"` not a key | (minor) falls back to default `l2` (correct by accident). |
| Card | features/client/pages/NutritionTrackerPage.jsx:110 | `variant="glass-l2"` not a key | (minor) falls back to default `l2` (correct by accident). |
| Card | features/client/pages/NutritionTrackerPage.jsx:363 | `variant="glass-l2"` not a key | (minor) falls back to default `l2` (correct by accident). |
| Card | features/client/pages/NutritionTrackerPage.jsx:430 | `variant="glass-l2"` not a key | (minor) falls back to default `l2` (correct by accident). |
| Card | features/client/pages/NutritionTrackerPage.jsx:478 | `variant="glass-l2"` not a key; padding via `className` instead of `padding` prop | falls back to default `l2` (correct by accident); `p-0` loses to built-in `p-5` (stylesheet order) -> wrong padding. |
| Card | features/client/pages/TransformPreviewPage.jsx:271 | `variant="glass-l2"` not a key; padding via `className` instead of `padding` prop | falls back to default `l2` (correct by accident); `sm:p-10` loses to built-in `sm:p-6` -> wrong padding. |
| Card | features/client/pages/TransformPreviewPage.jsx:417 | `variant="glass-l2"` not a key | (minor) falls back to default `l2` (correct by accident). |
| Card | features/client/pages/TransformPreviewPage.jsx:488 | `variant="glass-l2"` not a key | (minor) falls back to default `l2` (correct by accident). |
| Card | features/client/pages/TransformPreviewPage.jsx:543 | `variant="glass-l2"` not a key | (minor) falls back to default `l2` (correct by accident). |
| Card | features/client/pages/TransformPreviewPage.jsx:559 | `variant="glass-l2"` not a key | (minor) falls back to default `l2` (correct by accident). |
| Card | features/manager/pages/ManagerLoginPage.jsx:47 | `variant="glass-l3"` not a key (l1/l2/l3/dark/dense/flat); padding via `className` instead of `padding` prop | falls back to `l2` (70% white, 8px blur, 24px radius) instead of l3 (90% white, 16px blur, 28px radius); `sm:p-10` loses to built-in `sm:p-6` -> wrong padding; `shadow-2xl` loses to built-in `shadow-card`. |
| Card | features/trainer/pages/TrainerListingPage.jsx:239 | `variant="glass-l2"` not a key; padding via `className` instead of `padding` prop | falls back to default `l2` (correct by accident); `p-12` loses to built-in `p-5` (stylesheet order) -> wrong padding. |
| Card | features/trainer/pages/TrainerListingPage.jsx:260 | `variant="glass-l2"` not a key; padding via `className` instead of `padding` prop | falls back to default `l2` (correct by accident); no padding passed but built-in `p-5 sm:p-6` applies around full-bleed content -> wrong padding. |
| Card | features/trainer/pages/TrainerPublicProfilePage.jsx:104 | `variant="glass-l2"` not a key; padding via `className` instead of `padding` prop | falls back to default `l2` (correct by accident); `p-0` loses to built-in `p-5` (stylesheet order) -> wrong padding. |
| Card | features/trainer/pages/TrainerPublicProfilePage.jsx:169 | `variant="glass-l2"` not a key | (minor) falls back to default `l2` (correct by accident). |
| Card | features/trainer/pages/TrainerPublicProfilePage.jsx:199 | `variant="glass-l2"` not a key | (minor) falls back to default `l2` (correct by accident). |
| Card | features/trainer/pages/TrainerPublicProfilePage.jsx:235 | `variant="glass-l2"` not a key | (minor) falls back to default `l2` (correct by accident). |
| Card | features/trainer/pages/TrainerPublicProfilePage.jsx:265 | `variant="glass-l2"` not a key | (minor) falls back to default `l2` (correct by accident). |
| Card | features/trainer/pages/TrainerPublicProfilePage.jsx:76 | `variant="glass-l2"` not a key; padding via `className` instead of `padding` prop | falls back to default `l2` (correct by accident); `p-10` loses to built-in `p-5` (stylesheet order) -> wrong padding. |
| Input | features/admin/pages/AuditLogsPage.jsx:88 | `className="h-11"` goes to the wrapper div, not the input (`inputClassName`) | (minor) Wrapper is 44px but input stays 52px -> control overflows its row by 8px; no label (see Part 4). |
| Input | features/admin/pages/ManagerManagementPage.jsx:218 | `className="h-11"` goes to the wrapper div, not the input (`inputClassName`) | (minor) Wrapper is 44px but input stays 52px -> control overflows its row by 8px; no label (see Part 4). |
| Input | features/admin/pages/SubscriptionManagementPage.jsx:108 | `className="h-11"` goes to the wrapper div, not the input (`inputClassName`) | (minor) Wrapper is 44px but input stays 52px -> control overflows its row by 8px; no label (see Part 4). |
| Input | features/admin/pages/TrainerApprovalsPage.jsx:221 | `className="h-11"` goes to the wrapper div, not the input (`inputClassName`) | (minor) Wrapper is 44px but input stays 52px -> control overflows its row by 8px; no label (see Part 4). |
| Input | features/admin/pages/UserManagementPage.jsx:144 | `className="h-11"` goes to the wrapper div, not the input (`inputClassName`) | (minor) Wrapper is 44px but input stays 52px -> control overflows its row by 8px; no label (see Part 4). |
| Input | features/manager/pages/ManagerApprovalsPage.jsx:169 | `className="h-11"` goes to the wrapper div, not the input (`inputClassName`) | (minor) Wrapper is 44px but input stays 52px -> control overflows its row by 8px; no label (see Part 4). |
| Input | features/manager/pages/TrainerMonitorPage.jsx:117 | `className="h-11"` goes to the wrapper div, not the input (`inputClassName`) | (minor) Wrapper is 44px but input stays 52px -> control overflows its row by 8px; no label (see Part 4). |
| Select | features/admin/pages/TrainerApprovalsPage.jsx:231 | `className="h-11"` goes to the wrapper div, not the select (`selectClassName`) | (minor) Wrapper 44px, select 52px -> misaligned with neighbouring filters. |
| Select | features/admin/pages/UserManagementPage.jsx:154 | `className="h-11"` goes to the wrapper div, not the select (`selectClassName`) | (minor) Wrapper 44px, select 52px -> misaligned with neighbouring filters. |
| Select | features/admin/pages/UserManagementPage.jsx:167 | `className="h-11"` goes to the wrapper div, not the select (`selectClassName`) | (minor) Wrapper 44px, select 52px -> misaligned with neighbouring filters. |

Padding note for Card rows: `Card` always emits `p-5 sm:p-6` (default `padding="md"`) and all 33 call sites also pass padding in `className`. Which one wins is decided by stylesheet order, verified by compiling with the project's Tailwind: `p-0 < p-10 < p-12 < p-5 < p-6 < p-8` and `sm:p-10 < sm:p-12 < sm:p-6 < sm:p-8`. So `p-0`, `p-10`, `p-12`, `sm:p-10`, `sm:p-12` passed by a page silently lose. Same for shadows: `shadow-2xl` loses to the built-in `shadow-card`.

### 1.3 Context hooks and providers

| Hook / provider | Returns / accepts | Call sites | Findings |
|---|---|---|---|
| `useAuth()` (shared/context/AuthContext.jsx:5) | `{ user, setUser, role, subscriptionTier, register, verifyOTP, login, googleAuth, logout, updateSubscription, loading }` | 32 | All 32 destructure only existing keys. OK. |
| `AuthProvider` | `children` | 1 (App.jsx:117) | Renders `{!loading && children}` (AuthContext.jsx:132): the whole app is a **blank page** until `/auth/me` resolves, with no loader; the `loading` branch in ProtectedRoute.jsx:11 is therefore unreachable. A failed network call keeps the stale localStorage user. |
| `useToast()` (ToastContext.jsx:7) | `{ success, error, info, warning, toast, confirm }` | 3 (TrainerRegisterPage.jsx:55, HevyWorkoutSection.jsx:28, NutritionTrackerPage.jsx:249) | All use `toast.success/info/error`. OK. Only 3 pages use the global toast; 6 pages keep a private toast (see 1.5). |
| `useConfirm()` (ToastContext.jsx:9) | `confirm({title,message,confirmText,cancelText,type}) -> Promise<boolean>` | 2 (HevyWorkoutSection.jsx:27, AIAssistantPage.jsx:48); 4 invocations | Args OK. **Bug in provider**: a window-level `keydown` listener resolves `true` on Enter (ToastContext.jsx:70). With focus on the Cancel button, pressing Enter fires this listener and confirms the destructive action. No focus trap, no initial focus. Dialog is styled dark (`bg-[#0E0E10]`, rose/amber) against the monochrome light system. |
| `ToastProvider` | `children` | 1 | Monkey-patches `window.alert` globally (ToastContext.jsx:83). No `alert()`/`window.confirm` calls remain in src. Toast colours (emerald/rose/amber/sky) are off-palette. Fixed 4s, no pause on hover. |
| `globalToast` | mutable export | 0 imports | Dead export. |
| `useSocket()` (SocketContext.jsx:8) | the socket instance (or null) | 4 | Used as `const socket = useSocket()`. OK. Notifications use icon `/logo.png` which does not exist (SocketContext.jsx:30, 49). |
| `useTheme()` (ThemeContext.jsx:5) | `{ theme: 'editorial', toggleTheme: no-op }` | 0 | Dead hook. `tailwind.config.js` still declares `darkMode` and tokens.css ships a full `.dark` block that can never activate (ThemeProvider removes the class). |
| `ProtectedRoute` | `allowedRoles` | 4 | OK. Uses undefined `bg-canvas` (lines 34, 65). |
| Layouts (`MainLayout`, `AuthLayout`, `ClientAppLayout`, `DashboardLayout`) | no props | 1 / 1 / 1 / 3 | OK. `DashboardLayout.clientNav` (DashboardLayout.jsx:37-50, 12 items) is dead: client routes render inside `ClientAppLayout`, never `DashboardLayout`. |

### 1.4 Defects inside the shared components themselves (found while reading source)

| Component | file:line | Defect | Effect |
|---|---|---|---|
| GlobalLoader | shared/components/GlobalLoader.jsx:10 | `border-3` is not a Tailwind 3 class; preflight border width is 0 | **Spinner ring is invisible**; only the pulsing "Loading..." text shows (Suspense fallback for every lazy route). |
| OtpInput | shared/components/Input.jsx:254-256 | `value.split('')` then sparse assignment and `join('')` | Typing into box 3 while boxes 1-2 are empty moves the digit to box 1; no paste handling; no `autoComplete="one-time-code"`. |
| FileDrop | shared/components/Input.jsx:309-354 | single file only, `fileName` controlled externally, no keyboard activation on the `<label>`, input `className="hidden"` | Not focusable by keyboard; cannot satisfy the multi-document upload both callers need. |
| Modal | shared/components/Modal.jsx:46,80 | hard-coded `id="modal-title"`; no focus trap / focus return; `animate-in fade-in slide-in-from-bottom-*` undefined | Duplicate ids when modals stack (HevyWorkoutSection mounts 3 modals); Tab escapes the dialog; no enter animation. |
| Modal | shared/components/Modal.jsx:76 | header (incl. the only close button) renders only when `title` is set | Title-less modal has no close affordance other than backdrop/Esc. All 27 current sites pass `title`. |
| Skeleton / SkeletonAvatar | shared/components/Skeleton.jsx:1,41-45 | `Skeleton` ignores `style`; `SkeletonAvatar` passes its size through `style` | `SkeletonAvatar` renders 0x0 (currently unused). |
| Accordion | shared/components/EditorialPrimitives.jsx:362-366 | no `aria-expanded` / `aria-controls` | State not announced. |
| SegmentedControl | shared/components/EditorialPrimitives.jsx:334 | no `role="tablist"`/`aria-pressed` | Unused, but would be inaccessible. |
| Toast | shared/components/Toast.jsx:12 | effect depends on `onClose`; callers pass an inline arrow | Auto-dismiss timer restarts on every parent re-render, so the toast can outlive its 3.5s duration (ProgressTrackerPage.jsx:1319). |
| Avatar / Badge / AdaptiveText / ScrollReveal / RecruiterGuideModal | shared/components/ | never imported | Dead; pages hand-roll initials avatars at 24 places instead (1.5). |
| AdaptiveText, HeroComposition | AdaptiveText.jsx:13, EditorialPrimitives.jsx:447 | default image `/images/hero/hero-full-bleed-athlete.jpg` | File does not exist. |
| ErrorBoundary, Footer, StatTile, OtpInput | ErrorBoundary.jsx:23, Footer.jsx:28,55, EditorialPrimitives.jsx:184, Input.jsx:289 | `font-['Syne']` | Syne is loaded from Google Fonts CDN at runtime (index.css:3), the only non-self-hosted asset; blocked/offline -> fallback font for wordmark and all stat numbers. |
| NotificationDropdown | shared/components/NotificationDropdown.jsx:5 | `theme` prop destructured, never used, never passed | Dead prop. |

### 1.5 Duplicate implementations of the same concept

| Concept | Implementations | Where |
|---|---|---|
| Button | (a) `shared/components/Button.jsx` - 112 uses in 33 files. (b) raw `<button className="btn-primary/btn-secondary/btn-danger ...">` - 65 uses in 16 files, **classes undefined** so these render as bare text: CheckoutPage 3, ClientProfilePage 4, ClientSettingsPage 2, FoodAIPage 4, MyCoachPage 9, SchedulePage 7, CertificatesPage 1, ClientListPage 3, ClientProgressDashboardPage 1, DietPlansPage 3, EarningsPage 5, TrainerDashboardPage 2, TrainerPlanBuilderPage 6, TrainerProfileEditPage 2, TrainerSchedulePage 10, WorkoutPlansPage 3. (c) raw `<button>` with one-off utility strings - 232 `<button` tags in 52 files in total (HevyWorkoutSection 22, MyCoachPage 13, TrainerSchedulePage 12, TrainerPlanBuilderPage 11, SchedulePage 9, GroupSessionPage 9, ChatWindowPage 9). (d) `.btn-tactile` in tokens.css:227. (e) link-styled-as-button in EmptyState.jsx:38-43. |
| Toast | (a) `ToastProvider` top-centre pill (ToastContext.jsx:119) used by 3 files. (b) `shared/components/Toast.jsx` bottom-right pill, used once (ProgressTrackerPage.jsx:1319). (c) page-local `useState` toast banners rendered inline: ManagerManagementPage.jsx:25/209, CheckoutPage.jsx:15/349/487, SchedulePage.jsx:51/241, EarningsPage.jsx:22/259, TrainerSchedulePage.jsx:46/236. (d) patched `window.alert` (ToastContext.jsx:83). |
| Modal / overlay | (a) `shared/components/Modal.jsx` - 27 uses. (b) confirm dialog markup in ToastContext.jsx:154-250. (c) incoming-call dialog GlobalCallListener.jsx:61. (d) full-screen VideoCallModal.jsx:227. (e) mobile "More" sheet DashboardLayout.jsx:389. (f) mobile nav scrim Navbar.jsx:255. (g) AI sidebar scrim AIAssistantPage.jsx:277. None of (b)-(g) share focus/scroll-lock logic with (a). |
| Confirm | (a) `useConfirm()` promise dialog - 4 calls (HevyWorkoutSection.jsx:281, 401, 417; AIAssistantPage.jsx:108). (b) hand-built confirm inside `<Modal>`: TrainerSchedulePage.jsx:490 (delete slot), PayoutManagementPage.jsx:178/220, TrainerApprovalsPage.jsx:255. (c) user suspend/reactivate fires directly from the button with no confirm step (UserManagementPage.jsx:123, 264 -> handleSuspend :53). No `window.confirm`/`alert` calls remain. |
| Select / dropdown | (a) shared `Select` - 8 uses. (b) raw `<select>` - 19 uses in 11 files (ClientProfilePage.jsx:215, 288, 301, 315; ProgressTrackerPage.jsx:894, 1095, 1107, 1233; TrainerSchedulePage.jsx:394, 406; DietPlansPage.jsx:166; WorkoutPlansPage.jsx:166; MyCoachPage.jsx:437; CustomExerciseModal.jsx:75, 90; ExerciseSelectorModal.jsx:100; TrainerProfileEditPage.jsx:223). (c) hover-only custom dropdown TrainerListingPage.jsx:171-205. (d) click dropdowns: Navbar.jsx:165, DashboardLayout.jsx profile menu, NotificationDropdown.jsx. |
| Text input | shared `Input` 44 uses vs raw `<input>` 74 uses in 23 files, raw `<textarea>` 6 vs `Textarea` 4. Raw ones re-declare their own height/radius/focus ring (often with undefined `focus:ring-ink-950/20`). |
| Skeleton / loading | (a) `Skeleton`, `SkeletonCard`, `SkeletonStat` (11 uses in 3 pages). (b) Table's own `animate-pulse` rows (Table.jsx:16-18). (c) inline `animate-pulse` blocks: ClientDashboardPage.jsx:312, 361; FoodAIPage.jsx:262; MyCoachPage.jsx:410; MyPlansPage.jsx:281; LandingPage.jsx:259. (d) spinners: GlobalLoader, Button's Loader2, and 18 inline `animate-spin` spinners (AdminDashboardPage.jsx:209, 244, 308; CheckoutPage.jsx:258, 468; GroupSessionPage.jsx:369, 395, 479, 492; SchedulePage.jsx:275, 411; ClientSettingsPage.jsx:203; FoodAIPage.jsx:265; FreeDietPlanPage.jsx:405; NutritionTrackerPage.jsx:350; TransformPreviewPage.jsx:46; TrainerPublicProfilePage.jsx:66; ExerciseHistoryModal.jsx:189; VideoCallModal.jsx:216). (e) `loading ? '...' : value` strings in StatTiles (ManagerDashboardPage.jsx:90-105, EarningsPage.jsx:292-302). |
| Empty state | `EmptyState` 9 uses vs hand-written empty blocks: AdminDashboardPage.jsx:310, ExerciseSelectorModal.jsx:172, HevyWorkoutSection.jsx:344, 746, ChatListPage.jsx:35, ChatWindowPage.jsx:343, NutritionTrackerPage.jsx:546, ProgressTrackerPage.jsx:738, 756, 1041, SchedulePage.jsx:254, PastWorkoutsFeed.jsx:11. |
| Avatar | `Avatar.jsx` unused; initials/photo circles hand-built at 24 places, e.g. ManagerManagementPage.jsx:143, TrainerApprovalsPage.jsx:101, UserManagementPage.jsx:76, 227, ChatListPage.jsx:136, 220, ChatWindowPage.jsx:169, 292, MyCoachPage.jsx:261, ClientListPage.jsx:46, TrainerDashboardPage.jsx:194, 238, DashboardLayout.jsx:225, 299. |
| Status pill / badge | `StatusPill` (broken, 10 uses), `Badge` (unused), plus inline pills: TrainerSchedulePage.jsx:29/280 (`statusStyles` map), ClientListPage.jsx:77, EarningsPage.jsx:250, SubscriptionManagementPage.jsx:51, ClientSettingsPage.jsx:221, 236. |
| Tabs | `SegmentedControl` unused; hand-built tab bars at TrainerApprovalsPage.jsx:206, ManagerApprovalsPage.jsx:156, ClientSettingsPage.jsx:83, MyPlansPage.jsx:324, 340, ProgressTrackerPage.jsx:680, 918, TransformPreviewPage.jsx:463, TrainerPlanBuilderPage.jsx:269. |
| Progress bar / ring | `ProgressBar` 1 use, `Ring`/`MacroTile` unused; inline bars at ClientDashboardPage.jsx:446, 642, 658, 674, ClientSettingsPage.jsx:253, FoodAIPage.jsx:25, MyPlansPage.jsx:462, NutritionTrackerPage.jsx:54, 185, RestTimerPill.jsx:56; inline SVG rings in ClientDashboardPage.jsx:74, NutritionTrackerPage.jsx:441, ProgressTrackerPage.jsx. |
| Page shell | Client pages use top `Navbar` (`ClientAppLayout`), trainer/admin/manager use sidebar `DashboardLayout`; auth pages LoginPage/RegisterPage/Trainer*/AdminLogin/ManagerLogin build their own full-page layout while Forgot/Reset/Verify use `AuthLayout`. |


## Part 2 - Undefined CSS classes

Defined set = Tailwind 3.4 core + `tailwind.config.js` extensions (colors ink-{950,700,500,300,100}, headline, label, canvas-{top,mid,bottom}, dense-{top,bottom}, status-{success,warning,danger}[-bg], glass-{border,line}; fonts sans/editorial/syne; text-display-{xl,l,m,s}, text-eyebrow; rounded-{label,sm,control,input,tile,panel}; shadow-{subtle,card,hover,elevated,hero}; backdrop-blur-{xs,l1,l2,l3,dark}; z-{bg,headline,cutout,panels,nav,fab,dropdown,modal,toast}; ease-{editorial,smooth}; duration-{micro,fast,normal,reveal}) + custom classes in CSS files. `plugins: []`.

Custom classes that DO exist: `.animate-slide-up` (src/index.css:130), `.animate-shake` (src/index.css:134), `.animate-pulse-glow` (src/index.css:138), `.animate-marquee` (src/index.css:142), `.zone-breathe` (src/index.css:152), `.camera-float` (src/index.css:156), `.shimmer-bg` (src/index.css:160), `.result-pop` (src/index.css:166), `.dark` (src/styles/tokens.css:89), `.glass-l1` (src/styles/tokens.css:125), `.glass-l2` (src/styles/tokens.css:125), `.glass-l3` (src/styles/tokens.css:125), `.canvas-studio` (src/styles/tokens.css:145), `.canvas-dense` (src/styles/tokens.css:151), `.glass-dark` (src/styles/tokens.css:202), `.card-hover-lift` (src/styles/tokens.css:211), `.btn-tactile` (src/styles/tokens.css:226), `.label-box` (src/styles/tokens.css:238), `.plus-chip` (src/styles/tokens.css:255), `.meta-corner` (src/styles/tokens.css:270), `.editorial-display-xl` (src/styles/tokens.css:280), `.editorial-display-l` (src/styles/tokens.css:289), `.editorial-display-m` (src/styles/tokens.css:298), `.editorial-headline` (src/styles/tokens.css:307), `.font-display-num` (src/styles/tokens.css:316).

**62 distinct undefined classes, 535 uses.** Systemic causes:
1. A second, never-written component layer is assumed (`btn-primary`, `btn-secondary`, `btn-danger`, `glass-tile`, `eyebrow`, `spotlight-*`).
2. Token names in pages do not match the config (`border-line`, `bg-canvas`, `bg-canvas-gradient`, `bg-dense`, `font-display`, `text-danger`, `border-success`, `text-ink-400`).
3. All theme colours are bare `var(--x)` strings, so every `/opacity` modifier on ink/status colours (`border-ink-950/20`, `bg-status-danger/10`, `focus:ring-ink-950/20` ...) produces no CSS. Fix once in config with `rgb(var(--x-rgb) / <alpha-value>)`.
4. Tailwind-4 / plugin names used on a Tailwind-3, plugin-less build (`shadow-xs`, `shadow-2xs`, `rounded-*-xs`, `blur-xs`, `animate-in`, `fade-in`, `slide-in-from-*`, `scrollbar-*`).

| Class | Defined? (where / effect) | Uses | Files | Examples (up to 5) |
|---|---|---|---|---|
| `border-line` | No. No `line` color in config (nearest: `glass.line` -> `border-glass-line`). `border-line` falls back to the preflight default border colour (#e5e7eb) instead of the token; `bg-line` dividers (LoginPage.jsx:210, 214; RegisterPage.jsx:357, 361) are invisible | 94 | 27 | features/auth/pages/AdminLoginPage.jsx:105, features/auth/pages/EmailVerifyPage.jsx:111, features/auth/pages/LoginPage.jsx:79, features/auth/pages/LoginPage.jsx:126, features/auth/pages/LoginPage.jsx:252 |
| `shadow-xs` | No. Tailwind 3 has no shadow-xs/2xs (v4 names) and config adds only subtle/card/hover/elevated/hero. No shadow | 80 | 15 | features/client/components/workout-tracker/ExerciseHistoryModal.jsx:277, features/client/components/workout-tracker/HevyWorkoutSection.jsx:479, features/client/components/workout-tracker/HevyWorkoutSection.jsx:492, features/client/components/workout-tracker/HevyWorkoutSection.jsx:530, features/client/components/workout-tracker/HevyWorkoutSection.jsx:627 |
| `eyebrow` | No. Config defines font-size `text-eyebrow`, not a class `eyebrow`. Text falls back to inherited size/case/tracking | 60 | 12 | features/client/pages/ClientProfilePage.jsx:194, features/client/pages/ClientProfilePage.jsx:204, features/client/pages/ClientProfilePage.jsx:214, features/client/pages/ClientProfilePage.jsx:227, features/client/pages/ClientProfilePage.jsx:257 |
| `btn-primary` | No. Not in index.css/tokens.css (only `.btn-tactile` exists); no @layer components. Button renders as unstyled text with only the extra utilities (text-xs, padding) | 34 | 14 | features/client/pages/CheckoutPage.jsx:464, features/client/pages/ClientProfilePage.jsx:242, features/client/pages/ClientProfilePage.jsx:331, features/client/pages/ClientProfilePage.jsx:354, features/client/pages/ClientSettingsPage.jsx:130 |
| `focus:ring-ink-950/20` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 31 | 10 | features/client/pages/ClientProfilePage.jsx:199, features/client/pages/ClientProfilePage.jsx:218, features/client/pages/ClientProfilePage.jsx:233, features/client/pages/ClientProfilePage.jsx:262, features/client/pages/ClientProfilePage.jsx:272 |
| `btn-secondary` | No. Not in index.css/tokens.css (only `.btn-tactile` exists); no @layer components. Button renders as unstyled text with only the extra utilities (text-xs, padding) | 26 | 14 | features/client/pages/CheckoutPage.jsx:400, features/client/pages/ClientProfilePage.jsx:183, features/client/pages/FoodAIPage.jsx:290, features/client/pages/MyCoachPage.jsx:304, features/client/pages/MyCoachPage.jsx:466 |
| `glass-tile` | No. Only .glass-l1/.glass-l2/.glass-l3/.glass-dark exist. Tile has no background/border/blur | 20 | 9 | features/client/pages/CheckoutPage.jsx:384, features/client/pages/ClientSettingsPage.jsx:216, features/client/pages/FoodAIPage.jsx:307, features/client/pages/FoodAIPage.jsx:381, features/client/pages/MyCoachPage.jsx:333 |
| `bg-canvas-gradient` | No. `canvas` only has top/mid/bottom shades; the gradient lives in CSS var --bg-canvas / class `.canvas-studio`. Page falls back to body background | 16 | 11 | App.jsx:93, features/auth/pages/AdminLoginPage.jsx:39, features/auth/pages/LoginPage.jsx:72, features/auth/pages/RegisterPage.jsx:191, features/auth/pages/RegisterPage.jsx:219 |
| `font-display` | No. fontFamily has sans/editorial/syne only (`.font-display-num` exists in tokens.css). Headings render in body font | 16 | 9 | features/client/pages/CheckoutPage.jsx:289, features/client/pages/CheckoutPage.jsx:386, features/client/pages/CheckoutPage.jsx:414, features/client/pages/CheckoutPage.jsx:441, features/client/pages/ClientProfilePage.jsx:164 |
| `animate-in` | No. tailwindcss-animate is not installed (plugins: []). Modal, toast, dropdown, accordion enter with no animation | 15 | 10 | features/auth/pages/EmailVerifyPage.jsx:47, features/auth/pages/RegisterPage.jsx:442, shared/components/EditorialPrimitives.jsx:375, shared/components/GlobalCallListener.jsx:61, shared/components/Input.jsx:77 |
| `fade-in` | No. tailwindcss-animate is not installed (plugins: []). Modal, toast, dropdown, accordion enter with no animation | 12 | 9 | features/auth/pages/EmailVerifyPage.jsx:47, features/auth/pages/RegisterPage.jsx:442, shared/components/EditorialPrimitives.jsx:375, shared/components/GlobalCallListener.jsx:61, shared/components/Input.jsx:77 |
| `bg-status-danger/10` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 9 | 8 | features/auth/pages/AdminLoginPage.jsx:65, features/auth/pages/ForgotPasswordPage.jsx:115, features/auth/pages/RegisterPage.jsx:344, features/auth/pages/RegisterPage.jsx:616, features/auth/pages/ResetPasswordPage.jsx:97 |
| `border-status-danger/30` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 9 | 8 | features/auth/pages/AdminLoginPage.jsx:65, features/auth/pages/ForgotPasswordPage.jsx:115, features/auth/pages/RegisterPage.jsx:344, features/auth/pages/RegisterPage.jsx:616, features/auth/pages/ResetPasswordPage.jsx:97 |
| `shadow-2xs` | No. Tailwind 3 has no shadow-xs/2xs (v4 names) and config adds only subtle/card/hover/elevated/hero. No shadow | 9 | 5 | features/client/components/workout-tracker/ExerciseHistoryModal.jsx:337, features/client/components/workout-tracker/ExerciseSelectorModal.jsx:136, features/client/components/workout-tracker/HevyWorkoutSection.jsx:504, features/client/components/workout-tracker/HevyWorkoutSection.jsx:546, features/client/components/workout-tracker/HevyWorkoutSection.jsx:637 |
| `bg-canvas` | No. `colors.canvas` is an object without DEFAULT (bg-canvas-top/mid/bottom exist). Falls back to body colour, so no gradient | 9 | 7 | features/client/pages/FreeDietPlanPage.jsx:65, features/client/pages/FreeDietPlanPage.jsx:910, shared/components/EditorialPrimitives.jsx:453, shared/components/ErrorBoundary.jsx:21, shared/components/GlobalLoader.jsx:5 |
| `border-danger/20` | No. Colours are namespaced `status-danger` / `status-success`; and see alpha note below | 8 | 6 | features/client/pages/ClientSettingsPage.jsx:185, features/client/pages/FoodAIPage.jsx:204, features/trainer/pages/CertificatesPage.jsx:55, features/trainer/pages/EarningsPage.jsx:261, features/trainer/pages/EarningsPage.jsx:341 |
| `border-success/20` | No. Colours are namespaced `status-danger` / `status-success`; and see alpha note below | 8 | 5 | features/client/pages/ClientSettingsPage.jsx:191, features/client/pages/ClientSettingsPage.jsx:221, features/trainer/pages/ClientListPage.jsx:77, features/trainer/pages/EarningsPage.jsx:250, features/trainer/pages/EarningsPage.jsx:261 |
| `border-ink-950/20` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 7 | 6 | features/auth/pages/LoginPage.jsx:85, features/auth/pages/RegisterPage.jsx:232, features/auth/pages/TrainerLoginPage.jsx:62, features/auth/pages/TrainerRegisterPage.jsx:217, features/client/pages/TransformPreviewPage.jsx:300 |
| `text-ink-400` | No. ink scale is 950/700/500/300/100 only. Text inherits parent colour | 5 | 3 | features/client/pages/ProgressTrackerPage.jsx:824, features/client/pages/ProgressTrackerPage.jsx:909, features/trainer/pages/TrainerProfileEditPage.jsx:192, features/trainer/pages/TrainerProfileEditPage.jsx:219, features/trainer/pages/TrainerSchedulePage.jsx:307 |
| `bg-line` | No. No `line` color in config (nearest: `glass.line` -> `border-glass-line`). `border-line` falls back to the preflight default border colour (#e5e7eb) instead of the token; `bg-line` dividers (LoginPage.jsx:210, 214; RegisterPage.jsx:357, 361) are invisible | 4 | 2 | features/auth/pages/LoginPage.jsx:210, features/auth/pages/LoginPage.jsx:214, features/auth/pages/RegisterPage.jsx:357, features/auth/pages/RegisterPage.jsx:361 |
| `py-0.2` | No. Not on the default spacing scale (0.5, 4, 5 exist). No size/padding applied | 4 | 2 | features/client/components/workout-tracker/ExerciseSelectorModal.jsx:221, features/client/pages/MyPlansPage.jsx:333, features/client/pages/MyPlansPage.jsx:349, features/client/pages/MyPlansPage.jsx:380 |
| `rounded-tl-xs` | No. `xs` step is Tailwind 4 only (config adds backdropBlur.xs, not blur.xs / borderRadius.xs) | 4 | 2 | features/client/pages/AIAssistantPage.jsx:404, features/client/pages/AIAssistantPage.jsx:424, features/client/pages/ChatWindowPage.jsx:307, features/client/pages/ChatWindowPage.jsx:307 |
| `scrollbar-hide` | No. No scrollbar plugin installed. Scrollbars stay visible / unstyled | 3 | 2 | features/client/pages/AIAssistantPage.jsx:236, features/client/pages/AIAssistantPage.jsx:326, features/trainer/pages/TrainerListingPage.jsx:212 |
| `rounded-tr-xs` | No. `xs` step is Tailwind 4 only (config adds backdropBlur.xs, not blur.xs / borderRadius.xs) | 3 | 2 | features/client/pages/AIAssistantPage.jsx:403, features/client/pages/ChatWindowPage.jsx:306, features/client/pages/ChatWindowPage.jsx:306 |
| `contrast-105` | No. Core scale is 0/50/75/100/125/150/200. Filter not applied | 2 | 2 | features/client/components/BeforeAfterSlider.jsx:57, shared/components/EditorialPrimitives.jsx:481 |
| `text-danger` | No. Colours are namespaced `status-danger` / `status-success`; and see alpha note below | 2 | 1 | features/client/pages/FoodAIPage.jsx:204, features/client/pages/FoodAIPage.jsx:207 |
| `hover:border-ink-950/40` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 2 | 2 | features/client/pages/FoodAIPage.jsx:231, features/trainer/pages/TrainerListingPage.jsx:181 |
| `border-3` | No. Border widths are 0/2/4/8. Preflight width is 0, so the GlobalLoader spinner ring is invisible | 2 | 2 | features/client/pages/FreeDietPlanPage.jsx:405, shared/components/GlobalLoader.jsx:10 |
| `btn-danger` | No. Not in index.css/tokens.css (only `.btn-tactile` exists); no @layer components. Button renders as unstyled text with only the extra utilities (text-xs, padding) | 2 | 1 | features/client/pages/MyCoachPage.jsx:312, features/client/pages/MyCoachPage.jsx:473 |
| `w-4.5` | No. Not on the default spacing scale (0.5, 4, 5 exist). No size/padding applied | 2 | 1 | features/client/pages/MyPlansPage.jsx:499, features/client/pages/MyPlansPage.jsx:603 |
| `h-4.5` | No. Not on the default spacing scale (0.5, 4, 5 exist). No size/padding applied | 2 | 1 | features/client/pages/MyPlansPage.jsx:499, features/client/pages/MyPlansPage.jsx:603 |
| `scrollbar-thin` | No. No scrollbar plugin installed. Scrollbars stay visible / unstyled | 2 | 1 | features/client/pages/ProgressTrackerPage.jsx:866, features/client/pages/ProgressTrackerPage.jsx:977 |
| `scrollbar-thumb-gray-200` | No. No scrollbar plugin installed. Scrollbars stay visible / unstyled | 2 | 1 | features/client/pages/ProgressTrackerPage.jsx:866, features/client/pages/ProgressTrackerPage.jsx:977 |
| `scrollbar-track-transparent` | No. No scrollbar plugin installed. Scrollbars stay visible / unstyled | 2 | 1 | features/client/pages/ProgressTrackerPage.jsx:866, features/client/pages/ProgressTrackerPage.jsx:977 |
| `bg-ink-950/10` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 2 | 1 | features/trainer/pages/TrainerPublicProfilePage.jsx:212, features/trainer/pages/TrainerPublicProfilePage.jsx:219 |
| `contrast-115` | No. Core scale is 0/50/75/100/125/150/200. Filter not applied | 1 | 1 | features/client/components/BeforeAfterSlider.jsx:42 |
| `scrollbar-none` | No. No scrollbar plugin installed. Scrollbars stay visible / unstyled | 1 | 1 | features/client/components/workout-tracker/ExerciseSelectorModal.jsx:126 |
| `rounded-br-xs` | No. `xs` step is Tailwind 4 only (config adds backdropBlur.xs, not blur.xs / borderRadius.xs) | 1 | 1 | features/client/pages/ChatWindowPage.jsx:306 |
| `rounded-bl-xs` | No. `xs` step is Tailwind 4 only (config adds backdropBlur.xs, not blur.xs / borderRadius.xs) | 1 | 1 | features/client/pages/ChatWindowPage.jsx:307 |
| `ring-ink-950/10` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 1 | 1 | features/client/pages/CheckoutPage.jsx:277 |
| `blur-xs` | No. `xs` step is Tailwind 4 only (config adds backdropBlur.xs, not blur.xs / borderRadius.xs) | 1 | 1 | features/client/pages/ClientDashboardPage.jsx:339 |
| `contrast-110` | No. Core scale is 0/50/75/100/125/150/200. Filter not applied | 1 | 1 | features/client/pages/LandingPage.jsx:346 |
| `bg-status-success/10` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 1 | 1 | features/client/pages/NutritionTrackerPage.jsx:134 |
| `border-status-success/30` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 1 | 1 | features/client/pages/NutritionTrackerPage.jsx:134 |
| `spotlight-warning` | No. Not defined anywhere. Alert box has no background | 1 | 1 | features/client/pages/ProgressTrackerPage.jsx:938 |
| `spotlight-success` | No. Not defined anywhere. Alert box has no background | 1 | 1 | features/client/pages/ProgressTrackerPage.jsx:939 |
| `bg-canvas-gradient/90` | No. `canvas` only has top/mid/bottom shades; the gradient lives in CSS var --bg-canvas / class `.canvas-studio`. Page falls back to body background | 1 | 1 | features/client/pages/SubscriptionPlansPage.jsx:41 |
| `hover:border-ink-950/50` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 1 | 1 | features/client/pages/TransformPreviewPage.jsx:300 |
| `bg-ink-950/50` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 1 | 1 | features/client/pages/TransformPreviewPage.jsx:306 |
| `from-ink-950/80` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 1 | 1 | features/client/pages/TransformPreviewPage.jsx:505 |
| `border-ink-950/30` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 1 | 1 | features/client/pages/TransformPreviewPage.jsx:516 |
| `focus:ring-ink-950/10` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 1 | 1 | features/trainer/pages/TrainerListingPage.jsx:164 |
| `from-ink-950/90` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 1 | 1 | features/trainer/pages/TrainerListingPage.jsx:273 |
| `via-ink-950/20` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 1 | 1 | features/trainer/pages/TrainerListingPage.jsx:273 |
| `via-ink-950/40` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 1 | 1 | features/trainer/pages/TrainerPublicProfilePage.jsx:112 |
| `border-ink-950/40` | No. Colour is declared as a bare `var(--x)` string (no `<alpha-value>`), so Tailwind cannot emit any `/opacity` variant; rule silently dropped | 1 | 1 | features/trainer/pages/TrainerPublicProfilePage.jsx:265 |
| `slide-in-from-top-2` | No. tailwindcss-animate is not installed (plugins: []). Modal, toast, dropdown, accordion enter with no animation | 1 | 1 | shared/components/Navbar.jsx:258 |
| `slide-in-from-bottom-3` | No. tailwindcss-animate is not installed (plugins: []). Modal, toast, dropdown, accordion enter with no animation | 1 | 1 | shared/components/Toast.jsx:28 |
| `bg-dense` | No. `colors.dense` has only top/bottom; class `.canvas-dense` exists but is not used. Dashboard shell has no dense background | 1 | 1 | shared/layouts/DashboardLayout.jsx:146 |
| `slide-in-from-bottom-full` | No. tailwindcss-animate is not installed (plugins: []). Modal, toast, dropdown, accordion enter with no animation | 1 | 1 | shared/layouts/DashboardLayout.jsx:393 |
| `slide-in-from-bottom-8` | No. tailwindcss-animate is not installed (plugins: []). Modal, toast, dropdown, accordion enter with no animation | 1 | 1 | shared/components/Modal.jsx:66 |
| `md:slide-in-from-bottom-4` | No. tailwindcss-animate is not installed (plugins: []). Modal, toast, dropdown, accordion enter with no animation | 1 | 1 | shared/components/Modal.jsx:66 |

Requested checklist: `btn-primary` undefined, `btn-secondary` undefined, `btn-danger` undefined, `glass-tile` undefined, `eyebrow` undefined, `bg-canvas` undefined, `bg-canvas-gradient` undefined, `bg-dense` undefined, `border-line` undefined, `font-display` undefined, `text-danger` undefined, `text-ink-400` undefined, `shadow-xs` undefined, `shadow-2xs` undefined, `rounded-xs` (only corner forms `rounded-tl/tr/bl/br-xs` are used; all undefined), `animate-in` / `fade-in` / `slide-in-*` undefined. `text-ink-950/700/500/300/100`, `bg-ink-*`, `rounded-panel/tile/control/input`, `shadow-card/elevated`, `font-syne`, `font-editorial`, `glass-l1/l2/l3`, `z-modal/z-toast/z-nav/z-fab` are defined. No `bg-surface-*` classes are used anywhere.

Also never generated: dynamic class `lg:grid-cols-${...}` at features/trainer/pages/TrainerDashboardPage.jsx:103 (Tailwind cannot see interpolated names; grid stays single column on desktop). Shared components themselves use undefined classes: Avatar.jsx:23,31, EmptyState.jsx:17, EditorialPrimitives.jsx:171,341,375,425,426,453,481, Input.jsx:77,403, Modal.jsx:50,66, Toast.jsx:28, GlobalLoader.jsx:5,10, ErrorBoundary.jsx:21, ProtectedRoute.jsx:34,65.


## Part 3 - Missing assets, dead files, dead routes, dead controls

### 3.1 Static assets referenced but missing from `frontend/public`

| Path | Referenced at | Effect |
|---|---|---|
| `/images/hero/hero-full-bleed-athlete.jpg` | shared/components/EditorialPrimitives.jsx:447 (HeroComposition default, rendered by the 404 page at App.jsx:94), shared/components/AdaptiveText.jsx:13 | Broken image on every 404. |
| `/images/hero/hero-runner.png` | App.jsx:101 (`imageSrc`, a prop HeroComposition ignores) | Missing, and never requested. |
| `/logo.png` | shared/context/SocketContext.jsx:30, 49 | Browser notifications show no icon (404 request each time). |

Present and referenced: `/favicon.svg`, `/fonts/fonts.css` + 6 woff2 (index.html:11-12, tokens.css:2), `/images/athlete-chubby.png`, `/images/athlete-fit.png`, `/images/hero/hero-athlete-cutout.png`, `/images/bw-hands-1.png`, `/videos/hero-bg.mp4`.

External runtime dependencies: Google Fonts Syne (index.css:3), `images.unsplash.com` (ProgressTrackerPage.jsx:1122, 1132; TrainerPublicProfilePage.jsx:38 - every trainer profile gets the same stock hero photo), `placehold.co` avatar placeholders (TrainerListingPage.jsx:64, TrainerPublicProfilePage.jsx:39), Razorpay checkout.js (CheckoutPage.jsx:125, EarningsPage.jsx:89).

Files in `public/` that nothing in `src/` or `index.html` references (26): athlete.png, icons.svg, trainer-bg.jpg, fonts/inter-tight.css (duplicate of fonts.css), images/ai-diet-meal-bowl.png, athlete-back-dark.png, bw-diet-1/2/3.png, bw-hands-2.png, dashboard-bg-2.jpg, diet-client-1/2/3.png, foodbackgroundcutted.png, hero_running_blur.jpg, transform-pair.png, images/hero/hero-ai.jpg, hero-athlete-editorial.jpg, hero-coach.jpg, hero-dashboard.jpg, hero-diet.jpg, hero-goal.jpg, hero-pages.jpg, videos/workouts/*.mp4 (2; may be served by URL from API data).

### 3.2 Source files never imported

| File | Note |
|---|---|
| shared/components/AdaptiveText.jsx | never imported; default mask image missing |
| shared/components/Avatar.jsx | never imported |
| shared/components/Badge.jsx | never imported |
| shared/components/RecruiterGuideModal.jsx | stub returning null ("decommissioned") |
| shared/components/ScrollReveal.jsx | never imported |
| assets/grow-purpose-coach.png, assets/hero.png, assets/pyro-coach.png, assets/react.svg, assets/vite.svg, assets/running_athlete.json | never imported (Vite template leftovers + unused art) |

Exports never used outside their file: `CombinedTags`, `Caption`, `MacroTile`, `Ring`, `SegmentedControl`, `ChatBubble` (EditorialPrimitives.jsx), `SkeletonAvatar`, `SkeletonTable` (Skeleton.jsx), default export of Input.jsx (only named `Input` is imported), `useTheme` (ThemeContext.jsx), `globalToast` (ToastContext.jsx), `getPreviousPerformance` (workoutUtils.js, internal use only). Dead data: `clientNav` in DashboardLayout.jsx:37-50. CSS classes defined but never used in JSX: `.animate-slide-up`, `.animate-pulse-glow`, `.zone-breathe`, `.result-pop`, `.canvas-studio`, `.canvas-dense`, `.label-box`, `.plus-chip`, `.editorial-display-xl/l/m`, `.editorial-headline`, `.font-display-num`.

Every page under `features/*/pages` is routed in App.jsx (52 lazy page modules, 57 `<Route path>` entries); no orphan pages.

### 3.3 Routes nothing navigates to

| Route (App.jsx line) | Status |
|---|---|
| `/dashboard/settings` (165) | **Unreachable from the UI.** The only link is `clientNav` in DashboardLayout.jsx:49, which is never rendered for clients (they get `ClientAppLayout` + `Navbar`, whose links are Home/Today/Plan/Coach/Nutrition/Food AI/Progress, Navbar.jsx:9-17). Password change and notification settings can only be reached by typing the URL. |
| `/auth/verify-email` (147) | No `navigate`/`Link` targets it; RegisterPage verifies OTP inline. Reachable only if the backend emails this URL. |
| `/auth/admin/login` (130), `/manager/login` (131) | No link anywhere (may be intentional, but an admin/manager who logs out lands on `/` with no path back). |
| `/auth/reset-password` (146) | Only via emailed link (expected). |
| `/dashboard/schedule` (163), `/dashboard/chat` (158) | Not in the client Navbar; reachable only through buttons on My Coach (MyCoachPage.jsx:331, 348). |
| `/dashboard/subscription` (164) | Only via PricingSection.jsx:280 when a `trainerId` query is present. |
| `/trainer/video/:sessionId`, `/dashboard/video/:sessionId` | ChatWindowPage.jsx:17-19 navigates with the other user's id as `sessionId`; SchedulePage.jsx:347 uses a slot id. Two different id types for one param. |

Wrong-destination navigation: LandingPage.jsx:445 sends `manager` and `wellness_coach` roles to `/dashboard` (ProtectedRoute then bounces them); Navbar.jsx:281 is the correct version of the same ternary.

### 3.4 `href="#"` / `to="#"`

| File:line | Detail |
|---|---|
| shared/layouts/DashboardLayout.jsx:310 | `to={role.includes('trainer') ? '/trainer/profile' : '#'}` - "profile" menu item is a dead `#` link for admin, manager **and `wellness_coach`** (the string does not include "trainer"). |

No literal `href="#"` elsewhere (only the skip link `#main-content`, MainLayout.jsx:21).

### 3.5 Buttons with no handler

| File:line | Button | Effect |
|---|---|---|
| features/client/pages/ChatWindowPage.jsx:189 | Voice Call (phone icon) | Does nothing. |
| features/client/pages/ChatWindowPage.jsx:204 | Details (info icon) | Does nothing. |
| features/client/pages/ChatWindowPage.jsx:356 | Attach File (paperclip) | Does nothing. |
| features/client/pages/ClientSettingsPage.jsx:130 | "Save Preferences" | Does nothing; the six toggles above it (line 123) are uncontrolled `defaultChecked={i % 2 === 0}` checkboxes, nothing is stored. Also styled with undefined `btn-primary`. |
| features/trainer/pages/TrainerListingPage.jsx:176 | Language / Price / Rating filter triggers | No onClick; menu opens only on mouse hover (see 4.4). |
| features/client/components/workout-tracker/ExerciseSelectorModal.jsx:229 | "+ Add" | No onClick of its own; relies on the parent row's click handler (works with mouse, row is not keyboard-focusable). |


## Part 4 - Accessibility / UX smell counts

### 4.1 Text under 12px (384 occurrences)

| Size | Occurrences | Files | Examples (cap 15) |
|---|---|---|---|
| text-[8px] | 1 | 1 | features/client/sections/PricingSection.jsx:120 |
| text-[9px] | 34 | 14 | features/client/components/workout-tracker/ExerciseHistoryModal.jsx:290, features/client/components/workout-tracker/ExerciseSelectorModal.jsx:221, features/client/components/workout-tracker/RestTimerPill.jsx:50, features/client/pages/ClientDashboardPage.jsx:386, features/client/pages/FreeDietPlanPage.jsx:742, features/client/pages/LandingPage.jsx:396, features/client/pages/MyPlansPage.jsx:377, features/client/pages/ProgressTrackerPage.jsx:1160, features/client/sections/PricingSection.jsx:161, shared/components/Avatar.jsx:3, shared/components/EditorialPrimitives.jsx:72, shared/components/NotificationDropdown.jsx:90, shared/components/VideoCallModal.jsx:285, shared/layouts/DashboardLayout.jsx:160 |
| text-[10px] | 224 | 56 | features/admin/pages/AdminDashboardPage.jsx:220, features/admin/pages/AuditLogsPage.jsx:56, features/admin/pages/SubscriptionManagementPage.jsx:51, features/admin/pages/TrainerApprovalsPage.jsx:115, features/admin/pages/UserManagementPage.jsx:88, features/auth/pages/EmailVerifyPage.jsx:52, features/auth/pages/ForgotPasswordPage.jsx:50, features/auth/pages/LoginPage.jsx:79, features/auth/pages/RegisterPage.jsx:196, features/auth/pages/ResetPasswordPage.jsx:62, features/auth/pages/TrainerLoginPage.jsx:56, features/auth/pages/TrainerRegisterPage.jsx:182, features/auth/pages/TrainerResubmitPage.jsx:71, features/client/components/BeforeAfterSlider.jsx:44, features/client/components/workout-tracker/ExerciseHistoryModal.jsx:130 |
| text-[11px] | 125 | 49 | features/admin/pages/AdminDashboardPage.jsx:140, features/admin/pages/UserManagementPage.jsx:247, features/auth/pages/AdminLoginPage.jsx:113, features/auth/pages/EmailVerifyPage.jsx:90, features/auth/pages/LoginPage.jsx:192, features/auth/pages/RegisterPage.jsx:420, features/auth/pages/ResetPasswordPage.jsx:125, features/auth/pages/TrainerLoginPage.jsx:159, features/auth/pages/TrainerRegisterPage.jsx:288, features/auth/pages/TrainerResubmitPage.jsx:206, features/client/components/workout-tracker/CustomExerciseModal.jsx:57, features/client/components/workout-tracker/ExerciseHistoryModal.jsx:358, features/client/components/workout-tracker/ExerciseSelectorModal.jsx:147, features/client/components/workout-tracker/HevyWorkoutSection.jsx:658, features/client/components/workout-tracker/PastWorkoutsFeed.jsx:44 |

Worst files: features/client/pages/FreeDietPlanPage.jsx (40), features/client/pages/ClientDashboardPage.jsx (31), features/client/pages/ProgressTrackerPage.jsx (25), features/client/pages/MyPlansPage.jsx (23), features/client/pages/LandingPage.jsx (18), features/client/components/workout-tracker/HevyWorkoutSection.jsx (17), features/client/components/workout-tracker/ExerciseHistoryModal.jsx (14), features/client/pages/NutritionTrackerPage.jsx (14), shared/components/EditorialPrimitives.jsx (13), features/client/pages/TransformPreviewPage.jsx (11). The shared primitives bake small text in: Badge 10px, StatusPill 10px, LabelBox 11px, MetaCorner 11px, PageHeader eyebrow 11px, StatTile label 11px, Input/Select/Textarea labels 11px, Button xs/sm 10-11px, Table headers 11px, Avatar xs 9px, Ring label 9px.

### 4.2 Icon-only buttons without an accessible name (11)

| File:line | Content |
|---|---|
| features/auth/pages/TrainerRegisterPage.jsx:549 | `<X size={14} />` |
| features/auth/pages/TrainerResubmitPage.jsx:171 | `<X size={14} />` |
| features/client/components/workout-tracker/ExerciseSelectorModal.jsx:89 | `<X size={14} />` |
| features/client/components/workout-tracker/HevyWorkoutSection.jsx:549 | `<X size={14} />` |
| features/client/pages/GroupSessionPage.jsx:544 | `<MessageSquare size={22} />` |
| features/client/pages/GroupSessionPage.jsx:577 | `<PhoneOff size={22} />` |
| features/client/pages/NutritionTrackerPage.jsx:179 | `<Edit2 size={12} />` |
| features/trainer/pages/TrainerPlanBuilderPage.jsx:376 | `<Trash2 size={15} />` |
| features/trainer/pages/TrainerPlanBuilderPage.jsx:451 | `<Trash2 size={15} />` |
| features/trainer/pages/TrainerProfileEditPage.jsx:192 | `<X size={12} />` |
| features/trainer/pages/TrainerProfileEditPage.jsx:219 | `<X size={12} />` |

Plus 4 icon-only buttons that have only `title` (not reliably announced) and no handler: features/client/pages/ChatWindowPage.jsx:189, 204, 356 (and :195 video-call, which works).

### 4.3 Form controls without a bound label

- Raw `<input>/<select>/<textarea>` with no `aria-label`, no `id` matched by a `htmlFor`, and not wrapped in a `<label>`: **86**. Most have a visual `<label>` sibling with no `htmlFor` (77 `<label>` elements in src lack `htmlFor`), so clicking the label does nothing and screen readers announce an unnamed field.
- Shared `<Input>/<Select>` used without `label` (placeholder-only): **15**.

Per file (raw controls): trainer/pages/TrainerPlanBuilderPage.jsx 16; client/pages/ProgressTrackerPage.jsx 11; client/pages/ClientProfilePage.jsx 10; client/components/workout-tracker/HevyWorkoutSection.jsx 6; trainer/pages/EarningsPage.jsx 5; trainer/pages/TrainerProfileEditPage.jsx 5; trainer/pages/TrainerSchedulePage.jsx 5; client/components/workout-tracker/CustomExerciseModal.jsx 3; client/pages/ClientSettingsPage.jsx 3; client/pages/MyCoachPage.jsx 3; trainer/pages/DietPlansPage.jsx 3; trainer/pages/WorkoutPlansPage.jsx 3; client/components/workout-tracker/ExerciseSelectorModal.jsx 2; client/pages/NutritionTrackerPage.jsx 2; client/pages/SchedulePage.jsx 2; client/components/workout-tracker/ExerciseHistoryModal.jsx 1; client/pages/AIAssistantPage.jsx 1; client/pages/ChatListPage.jsx 1; client/pages/ChatWindowPage.jsx 1; trainer/pages/ClientListPage.jsx 1; trainer/pages/TrainerListingPage.jsx 1; shared/layouts/DashboardLayout.jsx 1.

Examples (cap 15):

| File:line | Control | Placeholder |
|---|---|---|
| features/client/components/workout-tracker/CustomExerciseModal.jsx:60 | `<input type=text>` | e.g. Incline Smith Machine Press |
| features/client/components/workout-tracker/ExerciseHistoryModal.jsx:156 | `<input type=text>` | Search exercises... |
| features/client/components/workout-tracker/ExerciseSelectorModal.jsx:80 | `<input type=text>` | Search by exercise name (e.g. Bench, Squat, Lat Pulldown)... |
| features/client/components/workout-tracker/HevyWorkoutSection.jsx:537 | `<input type=text>` | Search exercise to add (e.g. Bench Press, Squat, Bicep Curl)... |
| features/client/pages/AIAssistantPage.jsx:441 | `<input type=text>` | Message FitForge AI... |
| features/client/pages/ChatListPage.jsx:105 | `<input type=text>` | Search conversations... |
| features/client/pages/ChatWindowPage.jsx:364 | `<textarea>` | Type a message... |
| features/client/pages/ClientProfilePage.jsx:195 | `<input type=text>` |  |
| features/client/pages/ClientSettingsPage.jsx:149 | `<input type=password>` | •••••••• |
| features/client/pages/MyCoachPage.jsx:437 | `<select>` |  |
| features/client/pages/NutritionTrackerPage.jsx:171 | `<input type=number>` |  |
| features/client/pages/ProgressTrackerPage.jsx:894 | `<select>` |  |
| features/client/pages/SchedulePage.jsx:399 | `<input type=date>` |  |
| features/trainer/pages/ClientListPage.jsx:123 | `<input type=text>` | Search clients... |
| features/trainer/pages/DietPlansPage.jsx:154 | `<input type=text>` | e.g. High Protein Deficit 2400kcal |

Shared-component controls without label (all 15): features/admin/pages/AuditLogsPage.jsx:88, features/admin/pages/ManagerManagementPage.jsx:218, features/admin/pages/SubscriptionManagementPage.jsx:108, features/admin/pages/TrainerApprovalsPage.jsx:221, features/admin/pages/TrainerApprovalsPage.jsx:231, features/admin/pages/UserManagementPage.jsx:144, features/admin/pages/UserManagementPage.jsx:154, features/admin/pages/UserManagementPage.jsx:167, features/client/pages/MyPlansPage.jsx:727, features/client/pages/MyPlansPage.jsx:734, features/client/pages/MyPlansPage.jsx:740, features/client/pages/MyPlansPage.jsx:745, features/client/pages/MyPlansPage.jsx:752, features/manager/pages/ManagerApprovalsPage.jsx:169, features/manager/pages/TrainerMonitorPage.jsx:117.

Also: `FileDrop` label is a `<span>`, not associated with the hidden file input; `OtpInput` uses fixed ids `otp-box-N` (duplicates if two instances mount).

### 4.4 Hover-only disclosure (no focus / click / touch path)

| File:line | What | Verdict |
|---|---|---|
| features/trainer/pages/TrainerListingPage.jsx:176-189 | Language / price / rating filter menus: `opacity-0 invisible group-hover:opacity-100 group-hover:visible`, trigger button has no onClick | **Real.** Filters cannot be opened by keyboard or on touch devices. |
| features/client/pages/AIAssistantPage.jsx:258 | Delete-thread button `opacity-0 group-hover:opacity-100` | Real. Invisible on touch; focusable by keyboard while invisible. |
| features/client/pages/LandingPage.jsx:392 | Coach card price / CTA block revealed on hover only | Real on touch (price never shown). |
| features/client/pages/LandingPage.jsx:507 | Section-dot tooltip label | Minor (label only on hover; dots have no visible name otherwise). |
| features/client/pages/LandingPage.jsx:283 | Decorative glow | Not an issue. |

### 4.5 Hardcoded / fake data presented as real

| File:line | Shown to user | Why it is fake |
|---|---|---|
| features/trainer/pages/TrainerPublicProfilePage.jsx:34 (rendered :165) | Response "98%", sub "Avg. within 2h" | Literal for every coach. |
| features/trainer/pages/TrainerPublicProfilePage.jsx:31-33 | Rating 5.0, "12+" athletes, "5 yrs" | Fallbacks when the API has no value; new coach with 0 clients shows 12+ and 5.0 stars. |
| features/trainer/pages/TrainerPublicProfilePage.jsx:35-37 | Languages, specialties, bio | Invented defaults (`['Strength','Mobility','Conditioning']`, stock bio). |
| features/trainer/pages/TrainerPublicProfilePage.jsx:38 | Hero photo | Same Unsplash stock image for every coach. |
| features/trainer/pages/TrainerPublicProfilePage.jsx:40-48 | Prices 1999 / 3499 and a Mon-Sat availability grid | Fallback prices and a fabricated timetable when API returns none. |
| features/trainer/pages/TrainerListingPage.jsx:278 | Rating "5.0" | Shown when rating is 0/absent. |
| features/trainer/pages/TrainerListingPage.jsx:312 | Price 2999 | Fallback when price is 0. |
| features/client/pages/CheckoutPage.jsx:99-100 | 999 / 2499 | Fallback prices on the **payment** screen; differ from the profile page fallbacks (1999 / 3499). |
| features/client/pages/LandingPage.jsx:394 | "From 999/mo" | Fallback price. |
| features/client/pages/LandingPage.jsx:463, 469, 475 | "500+", "10,000+", "4.9 star" | Marketing stats, literals. |
| features/auth/pages/LoginPage.jsx:96 | "500+ COACHES ONLINE" | Literal (and not rendered anyway, MetaCorner ignores `rightText`). |
| features/client/pages/FoodAIPage.jsx:281 | "92% MATCH" | `result.confidence || 92`. |
| features/client/pages/FoodAIPage.jsx:175 | "VISION ENGINE v2.4" | Invented version label. |
| features/client/pages/ChatWindowPage.jsx:180 | "Coach - Online" | Literal; no presence data. |
| features/client/pages/ClientSettingsPage.jsx:218-222 | "Current Browser - Windows 11", "Kochi, India - Active Session", "Active Now" | Literal device/location for every user. |
| features/client/pages/ClientSettingsPage.jsx:237-254 | "ACTIVE - Wellness Coaching Plan - 999 / month", "NEXT BILLING Nov 15, 2026", usage bar at 25% | Literal subscription card regardless of the user's real tier (date is already in the past relative to today). |
| features/client/pages/ClientSettingsPage.jsx:123 | Notification toggles | Fake state (`defaultChecked={i % 2 === 0}`), never saved. |
| features/manager/pages/TrainerMonitorPage.jsx:154 | "Hourly: 999" | Fallback. |
| features/admin/pages/RevenueReportsPage.jsx:87, 92 | "5% TAKE RATE", "95% DISTRIBUTED" | Hardcoded captions (not rendered today because StatTile drops `meta`). |
| features/client/pages/TransformPreviewPage.jsx:538 | "4x sessions / week" | `t?.workoutsPerWeek || 4`. |
| features/manager/pages/ManagerReportsPage.jsx:144 | "Platform adherence is 100%" | Empty-state copy asserting a metric. |

### 4.6 Other-product names

| File:line | Text |
|---|---|
| features/client/pages/ClientDashboardPage.jsx:552 | "Log & Hevy tracker" (user-visible) |
| features/client/pages/MyPlansPage.jsx:301 | "Hevy Logger" (user-visible) |
| features/client/components/workout-tracker/HevyWorkoutSection.jsx (file + component name), features/client/pages/ProgressTrackerPage.jsx:712 | Component named after the competitor product |
| features/client/pages/CheckoutPage.jsx:366, 454 | "Razorpay" (legitimate payment-provider mention) |

### 4.7 Top 20 user-breaking problems

1. **Trainer certificate upload is dead** - `FileDrop` gets `onChange` instead of `onFileSelect`; no file ever reaches state. features/auth/pages/TrainerRegisterPage.jsx:530, features/auth/pages/TrainerResubmitPage.jsx:152.
2. **Every status pill says "active" in green** (suspended users, pending payouts, rejected trainers, expired subscriptions). 10 sites, e.g. features/admin/pages/UserManagementPage.jsx:97, features/admin/pages/PayoutManagementPage.jsx:100, features/admin/pages/TrainerApprovalsPage.jsx:137, features/manager/pages/ManagerReportsPage.jsx:93.
3. **65 buttons styled only by undefined `btn-primary` / `btn-secondary` / `btn-danger`** render as plain text, e.g. features/trainer/pages/TrainerSchedulePage.jsx:229, features/trainer/pages/EarningsPage.jsx:282, features/client/pages/MyCoachPage.jsx:304, 312, features/client/pages/CheckoutPage.jsx:464 (the Pay button).
4. **FAQ accordion renders empty boxes** - features/client/pages/SubscriptionPlansPage.jsx:72.
5. **23 `LabelBox text=` render empty white pills** - e.g. features/auth/pages/LoginPage.jsx:106-107, features/trainer/pages/TrainerListingPage.jsx:113-115, features/trainer/pages/TrainerPublicProfilePage.jsx:269 ("MOST POPULAR").
6. **All 29 page headers lose their subtitle/callout line** - e.g. features/admin/pages/AdminDashboardPage.jsx:93, features/trainer/pages/TrainerDashboardPage.jsx:78.
7. **All 35 stat tiles lose their secondary line** (`meta`/`sublabel`/`sub`) - e.g. features/trainer/pages/EarningsPage.jsx:292, features/admin/pages/RevenueReportsPage.jsx:82.
8. **Settings page unreachable** for clients - App.jsx:165; only link is dead nav in shared/layouts/DashboardLayout.jsx:49.
9. **Settings shows a fabricated subscription, billing date and device**, and "Save Preferences" does nothing - features/client/pages/ClientSettingsPage.jsx:123, 130, 218, 237-244.
10. **Trainer listing filters are hover-only with no click handler** (unusable on touch/keyboard) - features/trainer/pages/TrainerListingPage.jsx:176-189.
11. **Confirm dialog confirms on Enter even when Cancel is focused** - shared/context/ToastContext.jsx:70 (affects delete workout / delete chat thread).
12. **Global loading spinner is invisible** (`border-3`) - shared/components/GlobalLoader.jsx:10; plus blank screen during auth bootstrap - shared/context/AuthContext.jsx:132.
13. **404 page shows a broken image and drops its labels/caption** - App.jsx:94-101.
14. **`border-line` (94 uses, 27 files) and all `/opacity` ink/status colours are undefined** - borders fall back to the generic #e5e7eb default, and error banners (`bg-status-danger/10 border-status-danger/30`, e.g. features/auth/pages/AdminLoginPage.jsx:65) have no background or tinted border; focus rings `focus:ring-ink-950/20` (31 uses) are missing on raw inputs.
15. **`glass-tile` (20 uses) and `eyebrow` (60 uses) undefined** - tiles have no surface, eyebrow labels unstyled; e.g. features/client/pages/CheckoutPage.jsx:384, features/client/pages/ClientProfilePage.jsx:194.
16. **MetaCorner shows "FITFORGE" instead of the intended text at 18 sites**, including the step counter on both registration flows - features/auth/pages/RegisterPage.jsx:244, features/auth/pages/TrainerRegisterPage.jsx:229.
17. **Dead chat controls** (voice call, details, attach) - features/client/pages/ChatWindowPage.jsx:189, 204, 356; presence is a hardcoded "Online" at :180.
18. **Fake trust data on coach profiles and inconsistent fallback prices on checkout** - features/trainer/pages/TrainerPublicProfilePage.jsx:31-48, features/client/pages/CheckoutPage.jsx:99-100.
19. **Auth cards and several content cards get wrong padding/variant** (Card `variant="glass-l3"` invalid, className padding overridden) - 16 sites, e.g. features/auth/pages/LoginPage.jsx:139, features/trainer/pages/TrainerPublicProfilePage.jsx:76, 104.
20. **Profile menu link is `#` for admin, manager and wellness coach**; trainer dashboard grid class is built dynamically and never generated - shared/layouts/DashboardLayout.jsx:310, features/trainer/pages/TrainerDashboardPage.jsx:103. Also: no modal has a focus trap and 86 form controls have unbound labels (4.3).
