import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes, matchPath } from 'react-router-dom';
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
// Preload only code for links the visitor targets. No account data is fetched here.
function RouteUnavailable() {
  return (
    <div className="mx-auto max-w-md px-5 py-16 text-center" role="alert">
      <p className="font-semibold text-fg">This page couldn’t load.</p>
      <button className="mt-4 rounded-lg bg-primary-solid px-4 py-2 text-on-primary" onClick={() => window.location.reload()}>
        Reload page
      </button>
    </div>
  );
}

const routes = [];
function routePage(paths, load) {
  let ready;
  let pending;
  function preload() {
    if (!pending) {
      pending = load().then(module => {
        ready = module.default;
        return module;
      }).catch(error => {
        pending = null;
        throw error;
      });
    }
    return pending;
  }
  for (const path of paths) routes.push({ path, preload });
  const Deferred = lazy(() => preload().catch(() => ({ default: RouteUnavailable })));
  return function Page(props) {
    const Component = ready || Deferred;
    return <Component {...props} />;
  };
}

const pages = Object.entries(publicRoutes).map(([path, load]) => ({ path, Page: routePage([path], load) }));

function useRoutePreload() {
  useEffect(() => {
    const warm = event => {
      const link = event.target.closest?.('a[href]');
      if (!link || link.origin !== window.location.origin || link.pathname === window.location.pathname) return;
      if (event.type === 'pointerover' && (navigator.connection?.saveData || event.pointerType === 'touch')) return;
      const route = routes.find(item => matchPath(item.path, link.pathname));
      route?.preload().catch(() => {}); // A later navigation retries failed preloads.
    };
    const events = ['pointerover', 'focusin', 'pointerdown'];
    events.forEach(event => document.addEventListener(event, warm, true));
    return () => events.forEach(event => document.removeEventListener(event, warm, true));
  }, []);
}

// Route chunks import shared code from the entry bundle. Waiting for them at
// module scope would prevent both modules from finishing evaluation.
export async function prepareInitialRoute() {
  const first = routes.find(page => page.path === window.location.pathname);
  // If the initial download fails, React can still mount navigation and retry the route.
  if (first) await first.preload().catch(() => {});
}

const DashboardLayout = lazy(() => import('./layouts/DashboardLayout.jsx').catch(() => ({ default: RouteUnavailable })));
const LoginPage = routePage(['/login'], () => import('./pages/LoginPage.jsx'));
const RegisterPage = routePage(['/register'], () => import('./pages/RegisterPage.jsx'));
const ForgotPasswordPage = routePage(['/forgot-password'], () => import('./pages/ForgotPasswordPage.jsx'));
const HealthPage = routePage(['/health'], () => import('./pages/HealthPage.jsx'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'));

// Lazy-load authenticated workspace and admin screens to keep initial landing load lean.
const AnalyticsPage = routePage(['/analytics'], () => import('./pages/AnalyticsPage.jsx'));
const ChatPage = routePage(['/tenders/:id/chat', '/documents/:id/chat'], () => import('./pages/ChatPage.jsx'));
const CompanyKnowledgePage = routePage(['/company'], () => import('./pages/CompanyKnowledgePage.jsx'));
const DashboardPage = routePage(['/dashboard'], () => import('./pages/DashboardPage.jsx'));
const DocumentDetailsPage = routePage(['/documents/:id'], () => import('./pages/DocumentDetailsPage.jsx'));
const DocumentsLibraryPage = routePage(['/documents'], () => import('./pages/DocumentsLibraryPage.jsx'));
const MyBidsPage = routePage(['/bids'], () => import('./pages/MyBidsPage.jsx'));
const MyTendersPage = routePage(['/tenders'], () => import('./pages/MyTendersPage.jsx'));
const NotesPage = routePage(['/notes'], () => import('./pages/NotesPage.jsx'));
const ProfilePage = routePage(['/profile'], () => import('./pages/ProfilePage.jsx'));
const SettingsPage = routePage(['/settings'], () => import('./pages/SettingsPage.jsx'));
const TenderDetailsPage = routePage(['/tenders/:id'], () => import('./pages/TenderDetailsPage.jsx'));
const UploadTenderPage = routePage(['/tenders/new'], () => import('./pages/UploadTenderPage.jsx'));
const AdminBillingPage = routePage(['/admin/billing'], () => import('./pages/admin/AdminBillingPage.jsx'));
const AdminActivityPage = routePage(['/admin/activity'], () => import('./pages/admin/AdminActivityPage.jsx'));
const AdminOverviewPage = routePage(['/admin'], () => import('./pages/admin/AdminOverviewPage.jsx'));
const AdminTendersPage = routePage(['/admin/tenders'], () => import('./pages/admin/AdminTendersPage.jsx'));
const AdminUsersPage = routePage(['/admin/users'], () => import('./pages/admin/AdminUsersPage.jsx'));

export default function App() {
  useRoutePreload();
  return (
    <BrowserRouter useTransitions={false}>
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
