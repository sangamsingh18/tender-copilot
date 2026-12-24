import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import NativeNavigation from './mobile/Navigation.jsx';
import SeoHead from './components/SeoHead.jsx';
import { LoadingState } from './components/ui/States.jsx';
import MarketingLayout from './layouts/MarketingLayout.jsx';
import { AdminRoute, ProtectedRoute, PublicOnlyRoute } from './routes/guards.jsx';
import { guides } from './data/guides.js';

// Resolve the initial marketing route before replacing its static HTML.
const publicRoutes = {
  '/': () => import('./pages/marketing/LandingPage.jsx'),
  '/faq': () => import('./pages/marketing/FaqPage.jsx'),
  '/features': () => import('./pages/marketing/FeaturesPage.jsx'),
  '/how-it-works': () => import('./pages/marketing/HowItWorksPage.jsx'),
  '/pricing': () => import('./pages/marketing/PricingPage.jsx'),
  '/solutions': () => import('./pages/marketing/SolutionsPage.jsx'),
  ...Object.fromEntries(guides.map(guide => [guide.path, () => import('./pages/marketing/GuidePage.jsx')])),
};
const pages = Object.entries(publicRoutes).map(([path, load]) => ({ path, Page: lazy(load) }));

// Route chunks import shared code from the entry bundle. Waiting for them at
// module scope would prevent both modules from finishing evaluation.
export async function prepareInitialRoute() {
  const first = pages.find(page => page.path === window.location.pathname);
  if (first) first.Page = (await publicRoutes[first.path]()).default;
}

const DashboardLayout = lazy(() => import('./layouts/DashboardLayout.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const RegisterPage = lazy(() => import('./pages/RegisterPage.jsx'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage.jsx'));
const HealthPage = lazy(() => import('./pages/HealthPage.jsx'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'));

// Lazy-load authenticated workspace and admin screens to keep initial landing load lean.
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage.jsx'));
const ChatPage = lazy(() => import('./pages/ChatPage.jsx'));
const CompanyKnowledgePage = lazy(() => import('./pages/CompanyKnowledgePage.jsx'));
const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const DocumentDetailsPage = lazy(() => import('./pages/DocumentDetailsPage.jsx'));
const DocumentsLibraryPage = lazy(() => import('./pages/DocumentsLibraryPage.jsx'));
const MyBidsPage = lazy(() => import('./pages/MyBidsPage.jsx'));
const MyTendersPage = lazy(() => import('./pages/MyTendersPage.jsx'));
const NotesPage = lazy(() => import('./pages/NotesPage.jsx'));
const ProfilePage = lazy(() => import('./pages/ProfilePage.jsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'));
const TenderDetailsPage = lazy(() => import('./pages/TenderDetailsPage.jsx'));
const UploadTenderPage = lazy(() => import('./pages/UploadTenderPage.jsx'));
const AdminBillingPage = lazy(() => import('./pages/admin/AdminBillingPage.jsx'));
const AdminActivityPage = lazy(() => import('./pages/admin/AdminActivityPage.jsx'));
const AdminOverviewPage = lazy(() => import('./pages/admin/AdminOverviewPage.jsx'));
const AdminTendersPage = lazy(() => import('./pages/admin/AdminTendersPage.jsx'));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage.jsx'));

export default function App() {
  return (
    <BrowserRouter>
      <SeoHead />
      <NativeNavigation />
      <Suspense fallback={<LoadingState fullScreen label="Loading BidQuiver…" />}>
        <Routes>
          <Route element={<MarketingLayout />}>
            {pages.map(({ path, Page }) => <Route key={path} path={path} element={<Page />} />)}
          </Route>
          <Route path="/health" element={<HealthPage />} />

          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/tenders" element={<MyTendersPage />} />
              <Route path="/tenders/new" element={<UploadTenderPage />} />
              <Route path="/bids" element={<MyBidsPage />} />
              <Route path="/documents" element={<DocumentsLibraryPage />} />
              <Route path="/notes" element={<NotesPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/tenders/:id" element={<TenderDetailsPage />} />
              <Route path="/tenders/:id/chat" element={<ChatPage />} />
              <Route path="/documents/:id" element={<DocumentDetailsPage />} />
              <Route path="/documents/:id/chat" element={<ChatPage />} />
              <Route path="/company" element={<CompanyKnowledgePage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
          </Route>

          <Route element={<AdminRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path="/admin" element={<AdminOverviewPage />} />
              <Route path="/admin/billing" element={<AdminBillingPage />} />
              <Route path="/admin/users" element={<AdminUsersPage />} />
              <Route path="/admin/tenders" element={<AdminTendersPage />} />
              <Route path="/admin/activity" element={<AdminActivityPage />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
