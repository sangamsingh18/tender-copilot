import { BrowserRouter, Route, Routes } from 'react-router-dom';
import DashboardLayout from './layouts/DashboardLayout.jsx';
import MarketingLayout from './layouts/MarketingLayout.jsx';
import AnalyticsPage from './pages/AnalyticsPage.jsx';
import ChatPage from './pages/ChatPage.jsx';
import CompanyKnowledgePage from './pages/CompanyKnowledgePage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import DocumentDetailsPage from './pages/DocumentDetailsPage.jsx';
import DocumentsLibraryPage from './pages/DocumentsLibraryPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import HealthPage from './pages/HealthPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import MyBidsPage from './pages/MyBidsPage.jsx';
import MyTendersPage from './pages/MyTendersPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import FaqPage from './pages/marketing/FaqPage.jsx';
import FeaturesPage from './pages/marketing/FeaturesPage.jsx';
import HowItWorksPage from './pages/marketing/HowItWorksPage.jsx';
import LandingPage from './pages/marketing/LandingPage.jsx';
import PricingPage from './pages/marketing/PricingPage.jsx';
import SolutionsPage from './pages/marketing/SolutionsPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import TenderDetailsPage from './pages/TenderDetailsPage.jsx';
import UploadTenderPage from './pages/UploadTenderPage.jsx';
import AdminActivityPage from './pages/admin/AdminActivityPage.jsx';
import AdminOverviewPage from './pages/admin/AdminOverviewPage.jsx';
import AdminTendersPage from './pages/admin/AdminTendersPage.jsx';
import AdminUsersPage from './pages/admin/AdminUsersPage.jsx';
import { AdminRoute, ProtectedRoute, PublicOnlyRoute } from './routes/guards.jsx';

export default function App() {
  return (
    <BrowserRouter>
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
    </BrowserRouter>
  );
}
