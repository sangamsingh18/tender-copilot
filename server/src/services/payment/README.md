# Razorpay billing

Test mode is the default. Keep live billing disabled until Razorpay approves the website and the owner confirms the service delivered by each plan. Subscription payments do not change workspace privileges.

For production only, set BILLING_MODE=live, BILLING_LIVE_ENABLED=true and BILLING_ALLOW_TEST_CHECKOUT=false together with live API credentials and an independent live webhook secret. Configure the live webhook at /api/billing/webhook with the events listed below. Disable the test endpoint on this host at cutover after resolving open test mandates. Use the default INR catalog with no yearly plans. Live records use separate live_ collections. Switching modes hides the other history and does not stop renewals. Keep live webhook processing and cancellation available for existing mandates.

## Sandbox
 Use an isolated staging database and real local-password sessions. Keep the API on HTTPS and use a private randomly generated session secret. The browser receives the publishable test ID only when checkout is enabled.

## Configuration

Set the following on the API host. See `server/.env.example` and `payment.config.js`. Never prefix credentials with `VITE_`.

| Setting | Value |
| --- | --- |
| `BILLING_ALLOW_TEST_CHECKOUT` | Allows processing existing sandbox records and webhooks only on production. New sandbox checkouts require a non-production server. Never grant workspace privileges based on test payments. |
| `AUTH_DEV_MODE` | `false` |
| `AUTH_SESSION_SECRET` | A unique private secret |
| `MONGODB_URI` | An isolated MongoDB replica set with transactions and index creation |
| `CLIENT_URL` | Exact test frontend origin |
| `RAZORPAY_KEY_ID` | Test key ID starting with `rzp_test_` |
| `RAZORPAY_KEY_SECRET` | Corresponding secret |
| `RAZORPAY_WEBHOOK_SECRET` | Separate secret shared with the test webhook |
| `RAZORPAY_CURRENCY` | `INR` |
| `BILLING_PLAN_PRICES` | JSON keyed by `starter`, `professional` or `enterprise`, then `monthly` or `yearly`. Each value is a positive integer in paise for the entire term. Use `{}` until approved. |
| `BILLING_REFUNDS_ENABLED` | Defaults to false. Enable only for approved sandbox administrators. |

Plan presentation lives in `client/src/data/pricing.js`. Change rates in the server environment under deployment change control. Missing cycles stay unavailable. Monthly test mandates cover up to 12 payments. Cancellation is immediate. Switch tiers by cancelling and selecting another plan. No proration or role grants. After expiry the account can purchase another term. Payment history retains the plan and original amount. A receipt reference is not a tax invoice.

## Monthly flow

Use a replica set with transactions. Existing collections need no destructive migration. Mongoose creates BillingPlan, BillingMandate and BillingEvent collections. The unique sparse openOwner index reserves one open subscription per account. Retain old mandates for refund correlation. A timed-out creation is recovered by provider notes on retry. Never remove the reservation manually without checking Razorpay.

Authenticated routes under /api/billing include POST /subscriptions, /subscriptions/verify, /subscriptions/refresh and /subscriptions/cancel. GET /subscription returns the account summary. GET /payments and /payments/:id/receipt are owner-scoped. Monthly checkout uses the subscription ID. Legacy orders remain separate. The Plans API resolves matching monthly INR items on first use. Defaults are 49900, 99900 and 199900 paise when BILLING_PLAN_PRICES is unset. An explicit empty object disables checkout.

For Test Mode enable all available subscription events, including authenticated, activated, charged, pending, halted, paused, resumed, cancelled, completed and expired. Include payment.authorized, payment.captured, payment.failed, order.paid and refund events. Subscribe to payment.pending if available. Webhooks require the unmodified request body. Retry transient 409/5xx responses. A refund updates the transaction separately from mandate cancellation.

## Verification before live activation

1. Configure test auto-capture and a test webhook at `/api/billing/webhook` for `payment.captured`, `payment.failed`, `order.paid`, `refund.processed` and `refund.failed`. Keep the original JSON bytes intact. Follow [Razorpay webhook validation](https://razorpay.com/docs/webhooks/validate-test/) and [Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/).
2. Test both cycles in a browser. Check dismissal, rejection, delayed capture, closed browser, concurrent verification and replay. Confirm one term per captured order in Settings and the admin report. A signed event triggers an independent provider lookup. The API checks ownership on checkout, provider identity, order, amount and currency before transactionally updating the payment, subscription and audit log.
3. Test a full refund from a different administrator account. The request reserves a single refund attempt. Wait for provider confirmation. Reconcile ambiguous requests and extra captures against the provider dashboard before taking further action. Never automatically repeat an uncertain refund.
4. Persist test results, confirm the approved commercial terms, establish invoice and refund procedures, and review live-key isolation before activating live billing. No environment value alone enables live collection.

## Local regression suite

Run `node --test test/production.test.mjs test/recurring.test.mjs` from `server` with `BQ_TEST_MONGO` pointing at a local replica set on 127.0.0.1. The suite creates and drops only its randomly named test database. It uses the real SDK with a local HTTP adapter. It never submits payments to Razorpay.
