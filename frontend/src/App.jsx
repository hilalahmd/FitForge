import { Routes, Route, Navigate } from 'react-router-dom'
import { Suspense, lazy } from 'react'
import { AuthProvider } from './shared/context/AuthContext'
import { ThemeProvider } from './shared/context/ThemeContext'
import { ToastProvider } from './shared/context/ToastContext'
import { SocketProvider } from './shared/context/SocketContext'
import { ReauthProvider } from './shared/context/ReauthContext'
import ProtectedRoute from './shared/components/ProtectedRoute'
import GlobalLoader from './shared/components/GlobalLoader'
import ErrorBoundary from './shared/components/ErrorBoundary'

// Layouts
import MainLayout from './shared/layouts/MainLayout'
import AuthLayout from './shared/layouts/AuthLayout'
import DashboardLayout from './shared/layouts/DashboardLayout'
import ClientAppLayout from './shared/layouts/ClientAppLayout'

// ── Auth pages ───────────────────────────────────────────────────────────────
const LoginPage = lazy(() => import('./features/auth/pages/LoginPage'))
const RegisterPage = lazy(() => import('./features/auth/pages/RegisterPage'))
const TrainerLoginPage = lazy(() => import('./features/auth/pages/TrainerLoginPage'))
const TrainerRegisterPage = lazy(() => import('./features/auth/pages/TrainerRegisterPage'))
const TrainerResubmitPage = lazy(() => import('./features/auth/pages/TrainerResubmitPage'))

const AdminLoginPage = lazy(() => import('./features/auth/pages/AdminLoginPage'))
const ManagerLoginPage = lazy(() => import('./features/manager/pages/ManagerLoginPage'))
const AccountSecurityPage = lazy(() => import('./features/account/AccountSecurityPage'))
const ForgotPasswordPage = lazy(() => import('./features/auth/pages/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('./features/auth/pages/ResetPasswordPage'))
const EmailVerifyPage = lazy(() => import('./features/auth/pages/EmailVerifyPage'))

// ── Client — Public pages ────────────────────────────────────────────────────
const LandingPage = lazy(() => import('./features/client/pages/LandingPage'))
const FreeDietPlanPage = lazy(() => import('./features/client/pages/FreeDietPlanPage'))
const SubscriptionPlansPage = lazy(() => import('./features/client/pages/SubscriptionPlansPage'))
const TransformPreviewPage = lazy(() => import('./features/client/pages/TransformPreviewPage'))

// ── Client — Dashboard pages ─────────────────────────────────────────────────
const ClientDashboardPage = lazy(() => import('./features/client/pages/ClientDashboardPage'))
const MyPlansPage = lazy(() => import('./features/client/pages/MyPlansPage'))
const ProgressTrackerPage = lazy(() => import('./features/client/pages/ProgressTrackerPage'))
const SchedulePage = lazy(() => import('./features/client/pages/SchedulePage'))
const CheckoutPage = lazy(() => import('./features/client/pages/CheckoutPage'))
const ClientSettingsPage = lazy(() => import('./features/client/pages/ClientSettingsPage'))
const ClientProfilePage = lazy(() => import('./features/client/pages/ClientProfilePage'))
const MyCoachPage = lazy(() => import('./features/client/pages/MyCoachPage'))
const NutritionTrackerPage = lazy(() => import('./features/client/pages/NutritionTrackerPage'))
const FoodAIPage = lazy(() => import('./features/client/pages/FoodAIPage'))
const AIAssistantPage = lazy(() => import('./features/client/pages/AIAssistantPage'))

// ── Shared — Chat & Video (used by both client and trainer) ──────────────────
const ChatListPage = lazy(() => import('./features/client/pages/ChatListPage'))
const ChatWindowPage = lazy(() => import('./features/client/pages/ChatWindowPage'))
const GroupSessionPage = lazy(() => import('./features/client/pages/GroupSessionPage'))

// ── Trainer — Public pages ───────────────────────────────────────────────────
const TrainerListingPage = lazy(() => import('./features/trainer/pages/TrainerListingPage'))
const TrainerPublicProfilePage = lazy(() => import('./features/trainer/pages/TrainerPublicProfilePage'))

// ── Trainer — Dashboard pages ────────────────────────────────────────────────
const TrainerDashboardPage = lazy(() => import('./features/trainer/pages/TrainerDashboardPage'))
const ClientListPage = lazy(() => import('./features/trainer/pages/ClientListPage'))
const WorkoutPlansPage = lazy(() => import('./features/trainer/pages/WorkoutPlansPage'))
const DietPlansPage = lazy(() => import('./features/trainer/pages/DietPlansPage'))
const TrainerSchedulePage = lazy(() => import('./features/trainer/pages/TrainerSchedulePage'))
const EarningsPage = lazy(() => import('./features/trainer/pages/EarningsPage'))
const TrainerProfileEditPage = lazy(() => import('./features/trainer/pages/TrainerProfileEditPage'))
const CertificatesPage = lazy(() => import('./features/trainer/pages/CertificatesPage'))
const TrainerPlanBuilderPage = lazy(() => import('./features/trainer/pages/TrainerPlanBuilderPage'))
const ClientProgressDashboardPage = lazy(() => import('./features/trainer/pages/ClientProgressDashboardPage'))

// ── Admin — Dashboard pages ──────────────────────────────────────────────────
const AdminDashboardPage = lazy(() => import('./features/admin/pages/AdminDashboardPage'))
const TrainerApprovalsPage = lazy(() => import('./features/admin/pages/TrainerApprovalsPage'))
const UserManagementPage = lazy(() => import('./features/admin/pages/UserManagementPage'))
const ManagerManagementPage = lazy(() => import('./features/admin/pages/ManagerManagementPage'))
const PayoutManagementPage = lazy(() => import('./features/admin/pages/PayoutManagementPage'))
const RevenueReportsPage = lazy(() => import('./features/admin/pages/RevenueReportsPage'))
const SubscriptionManagementPage = lazy(() => import('./features/admin/pages/SubscriptionManagementPage'))
const AuditLogsPage = lazy(() => import('./features/admin/pages/AuditLogsPage'))

// ── Manager — Dashboard pages ────────────────────────────────────────────────
const ManagerDashboardPage = lazy(() => import('./features/manager/pages/ManagerDashboardPage'))
const ManagerApprovalsPage = lazy(() => import('./features/manager/pages/ManagerApprovalsPage'))
const ManagerReportsPage = lazy(() => import('./features/manager/pages/ManagerReportsPage'))
const TrainerMonitorPage = lazy(() => import('./features/manager/pages/TrainerMonitorPage'))

import Button from './shared/components/Button'
import { HeroComposition } from './shared/components/EditorialPrimitives'

// ── 404 ──────────────────────────────────────────────────────────────────────
function NotFoundPage() {
  return (
    <div className="min-h-screen bg-canvas-gradient text-ink-950 font-editorial flex flex-col items-center justify-center p-6 relative">
      <HeroComposition
        headline="404"
        headlineSize="display-xl"
        metaLeft="ERROR 404"
        metaRight="PAGE NOT FOUND"
        labels={["PAGE NOT FOUND"]}
        caption="This page doesn't exist or has moved. Check the address, or head back to the home page."
        imageSrc="/images/hero/hero-athlete-cutout.png"
      >
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-6">
          <Button variant="primary" onClick={() => window.location.assign('/')}>
            Back to home
          </Button>
        </div>
      </HeroComposition>
    </div>
  )
}

function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <ReauthProvider>
          <SocketProvider>
            <ErrorBoundary>
              <Suspense fallback={<GlobalLoader />}>
              <Routes>

              {/* ── Auth — self-contained pages (own layout) ── */}
              <Route path="/auth/login" element={<LoginPage />} />
              <Route path="/auth/register" element={<RegisterPage />} />
              <Route path="/auth/trainer-login" element={<TrainerLoginPage />} />
              <Route path="/auth/trainer-register" element={<TrainerRegisterPage />} />
              <Route path="/auth/trainer-resubmit" element={<TrainerResubmitPage />} />
              <Route path="/auth/admin/login" element={<AdminLoginPage />} />
              <Route path="/manager/login" element={<ManagerLoginPage />} />
              {/* Link used in "application needs changes" notifications */}
              <Route path="/trainer/resubmit" element={<Navigate to="/auth/trainer-resubmit" replace />} />

              {/* ── Public routes — MainLayout (Navbar + Footer) ── */}
              <Route element={<MainLayout />}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/free-diet-plan" element={<FreeDietPlanPage />} />
                <Route path="/trainers" element={<TrainerListingPage />} />
                <Route path="/trainers/:id" element={<TrainerPublicProfilePage />} />
                <Route path="/plans" element={<SubscriptionPlansPage />} />
              </Route>

              {/* ── Auth routes — AuthLayout (centered card) ── */}
              <Route element={<AuthLayout />}>
                <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/auth/reset-password" element={<ResetPasswordPage />} />
                <Route path="/auth/verify-email" element={<EmailVerifyPage />} />
              </Route>

              {/* ── Client Dashboard (Protected) ── */}
              <Route element={<ProtectedRoute allowedRoles={['user']} />}>
                <Route element={<ClientAppLayout />}>
                  <Route path="/dashboard" element={<ClientDashboardPage />} />
                  <Route path="/dashboard/plans" element={<MyPlansPage />} />
                  <Route path="/dashboard/progress" element={<ProgressTrackerPage />} />
                  <Route path="/dashboard/nutrition" element={<NutritionTrackerPage />} />
                  <Route path="/dashboard/food-ai" element={<FoodAIPage />} />
                  <Route path="/dashboard/chat" element={<ChatListPage />} />
                  <Route path="/dashboard/chat/:id" element={<ChatWindowPage />} />
                  <Route path="/dashboard/ai" element={<AIAssistantPage />} />
                  <Route path="/dashboard/coach" element={<MyCoachPage />} />
                  <Route path="/dashboard/video/:sessionId" element={<GroupSessionPage />} />
                  <Route path="/dashboard/schedule" element={<SchedulePage />} />
                  <Route path="/dashboard/subscription" element={<CheckoutPage />} />
                  <Route path="/dashboard/settings" element={<ClientSettingsPage />} />
                  <Route path="/dashboard/profile" element={<ClientProfilePage />} />
                  {/* The transformation API needs a signed-in client, so the page lives here (same URL). */}
                  <Route path="/transform-preview" element={<TransformPreviewPage />} />
                </Route>
              </Route>

              {/* ── Trainer Dashboard (Protected) ── */}
              <Route element={<ProtectedRoute allowedRoles={['trainer', 'wellness_coach']} />}>
                <Route element={<DashboardLayout />}>
                  <Route path="/trainer/dashboard" element={<TrainerDashboardPage />} />
                  <Route path="/trainer/clients" element={<ClientListPage />} />
                  <Route path="/trainer/analytics/:clientId" element={<ClientProgressDashboardPage />} />
                  <Route path="/trainer/workout-plans" element={<WorkoutPlansPage />} />
                  <Route path="/trainer/diet-plans" element={<DietPlansPage />} />
                  <Route path="/trainer/plans/build/:id" element={<TrainerPlanBuilderPage />} />
                  <Route path="/trainer/schedule" element={<TrainerSchedulePage />} />
                  <Route path="/trainer/earnings" element={<EarningsPage />} />
                  <Route path="/trainer/chat" element={<ChatListPage />} />
                  <Route path="/trainer/chat/:id" element={<ChatWindowPage />} />
                  <Route path="/trainer/video/:sessionId" element={<GroupSessionPage />} />
                  <Route path="/trainer/profile" element={<TrainerProfileEditPage />} />
                  <Route path="/trainer/certificates" element={<CertificatesPage />} />
                  <Route path="/trainer/security" element={<AccountSecurityPage />} />
                </Route>
              </Route>

              {/* ── Admin Dashboard (Protected) ── */}
              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route element={<DashboardLayout />}>
                  <Route path="/admin" element={<AdminDashboardPage />} />
                  <Route path="/admin/approvals" element={<TrainerApprovalsPage />} />
                  <Route path="/admin/users" element={<UserManagementPage />} />
                  <Route path="/admin/managers" element={<ManagerManagementPage />} />
                  <Route path="/admin/payouts" element={<PayoutManagementPage />} />
                  <Route path="/admin/revenue" element={<RevenueReportsPage />} />
                  <Route path="/admin/subscriptions" element={<SubscriptionManagementPage />} />
                  <Route path="/admin/audit-logs" element={<AuditLogsPage />} />
                  <Route path="/admin/security" element={<AccountSecurityPage />} />
                </Route>
              </Route>

              {/* ── Manager Dashboard (Protected) ── */}
              <Route element={<ProtectedRoute allowedRoles={['manager']} />}>
                <Route element={<DashboardLayout />}>
                  <Route path="/manager/dashboard" element={<ManagerDashboardPage />} />
                  <Route path="/manager/approvals" element={<ManagerApprovalsPage />} />
                  <Route path="/manager/reports" element={<ManagerReportsPage />} />
                  <Route path="/manager/users" element={<UserManagementPage />} />
                  <Route path="/manager/monitor" element={<TrainerMonitorPage />} />
                  <Route path="/manager/security" element={<AccountSecurityPage />} />
                </Route>
              </Route>

              {/* ── 404 ── */}
              <Route path="*" element={<NotFoundPage />} />

              </Routes>
            </Suspense>
            </ErrorBoundary>
          </SocketProvider>
          </ReauthProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}

export default App
