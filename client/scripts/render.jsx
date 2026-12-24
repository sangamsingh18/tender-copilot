import { renderToString } from 'react-dom/server';
import { Provider } from 'react-redux';
import { StaticRouter, Routes, Route } from 'react-router-dom';
import { store } from '../src/store/store.js';
import ThemeProvider from '../src/theme/ThemeProvider.jsx';
import { ToastProvider } from '../src/components/ui/Toast.jsx';
import MarketingLayout from '../src/layouts/MarketingLayout.jsx';
import NotFoundPage from '../src/pages/NotFoundPage.jsx';
import LandingPage from '../src/pages/marketing/LandingPage.jsx';
import FeaturesPage from '../src/pages/marketing/FeaturesPage.jsx';
import SolutionsPage from '../src/pages/marketing/SolutionsPage.jsx';
import PricingPage from '../src/pages/marketing/PricingPage.jsx';
import FaqPage from '../src/pages/marketing/FaqPage.jsx';
import HowItWorksPage from '../src/pages/marketing/HowItWorksPage.jsx';
import GuidePage from '../src/pages/marketing/GuidePage.jsx';

const pages = { '/': LandingPage, '/features': FeaturesPage, '/solutions': SolutionsPage,
  '/pricing': PricingPage, '/faq': FaqPage, '/how-it-works': HowItWorksPage };

export function render(path) {
  const Page = pages[path] || GuidePage;
  return renderToString(
    <Provider store={store}>
      <ThemeProvider>
        <ToastProvider>
          <StaticRouter location={path}>
            {path === '/404' ? <NotFoundPage /> : (
              <Routes>
                <Route element={<MarketingLayout />}>
                  <Route path={path} element={<Page />} />
                </Route>
              </Routes>
            )}
          </StaticRouter>
        </ToastProvider>
      </ThemeProvider>
    </Provider>
  );
}
