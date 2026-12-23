import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import NativeNavigation from './mobile/Navigation.jsx';
import SeoHead from './components/SeoHead.jsx';
import { LoadingState } from './components/ui/States.jsx';
import DashboardLayout from './layouts/DashboardLayout.jsx';
import MarketingLayout from './layouts/MarketingLayout.jsx';
import FaqPage from './pages/marketing/FaqPage.jsx';
import FeaturesPage from './pages/marketing/FeaturesPage.jsx';
import HowItWorksPage from './pages/marketing/HowItWorksPage.jsx';
import LandingPage from './pages/marketing/LandingPage.jsx';
import PricingPage from './pages/marketing/PricingPage.jsx';
import SolutionsPage from './pages/marketing/SolutionsPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import HealthPage from './pages/HealthPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import { AdminRoute, ProtectedRoute, PublicOnlyRoute } from './routes/guards.jsx';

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
            <Route path="/" element={<LandingPage />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/solutions" element={<SolutionsPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/faq" element={<FaqPage />} />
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
