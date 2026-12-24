# BidQuiver public search and analytics

## Publishing

Run `npm run build` and then `npm run test:mobile` in client. The Vite build creates the client bundles. The next step renders React with a signed-out store and a static router. It never requests account data. Marketing HTML, metadata, the XML sitemap, workspace shell, authentication shells and error page are written to dist. Deploy the whole directory with client/vercel.json.

The public origin is https://www.bidquiver.cv/. The apex redirects permanently to www. The Vercel alias keeps sessions and checkout returns on their original host. A host-specific noindex header and primary-domain canonical links prevent the alias from being an indexing target. Keep both origins in the API allowlist while both are in use. Allow the public assets in robots.txt. Access to private data still requires server authentication and authorization.

- Edit titles and summaries in src/config/seo.js. The build and src/components/SeoHead.jsx share them. Keep descriptions distinct.
- Add a practical guide to src/data/guides.js with a unique lower-case path, label, summary, steps and related link. It is registered for navigation, static generation and sitemap inclusion automatically. Link it from a relevant page or the footer in src/layouts/MarketingLayout.jsx.
- For a bespoke template also update src/App.jsx and scripts/render.jsx. Add any new private deep links to vercel.json so requests reach the noindex shell.
- Edit structured data in src/config/schema.js. FAQ answers come from the same src/data/faq.js as the visible page. Keep unverified ratings, offers and reviews out. The sharing card is public/bidquiver-share.png at 1200 by 630 pixels.
- Match the home page to AI tender management software and bid management software. Use Features for document analysis and compliance, Solutions for government contractors and IT providers, How it works for the RFP response workflow, and Pricing for plan comparisons. The two guides answer practical review and drafting questions. Do not promise tender discovery or automatic submission.

## Google Search Console

Add the bidquiver.cv Domain property. Copy Google's verification TXT value to the authoritative DNS provider at the root and verify. For a URL-prefix property on https://www.bidquiver.cv/ instead, set VITE_GOOGLE_SITE_VERIFICATION in Vercel Production to just the content token and redeploy. scripts/prerender-seo.mjs adds it to the static head. Submit https://www.bidquiver.cv/sitemap.xml and inspect the homepage and guides. Check https://www.bidquiver.cv/robots.txt after routing changes. Recheck structured data at https://validator.schema.org/ and https://search.google.com/test/rich-results.

## Optional GA4

Create a web stream for www.bidquiver.cv. Disable automatic page views, history changes and other Enhanced Measurement in that stream to avoid duplicate and unintended events. Set VITE_GA4_MEASUREMENT_ID to the public G- measurement ID in Vercel Production and redeploy. Never put secrets in VITE_ variables. Confirm the privacy notice, consent wording and retention settings with your organization before activation.

No Google tag loads until a visitor chooses Allow analytics. Analytics preferences in the footer lets them decline later. The tag runs in a separate no-referrer iframe. Public page views use canonical paths without query strings or fragments. No account profile, private document, form content or payment identifier is sent. With the variable absent the integration is off.

Check DebugView or Realtime for page_view, pricing_view, sign_up, login, subscription_click and begin_checkout. The payment success handler waits for backend verification. The existing test-only gateway emits test_payment_verified, which must never be counted as revenue. payment_verified is reserved for a future live integration. No contact form exists. The support page directs users to recovery, billing guidance and their administrator. Add a submission event only after a real form succeeds.

See [Google's manual pageview guidance](https://developers.google.com/analytics/devguides/collection/ga4/views).
