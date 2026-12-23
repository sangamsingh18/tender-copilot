# Razorpay test integration

This release rejects live keys, production checkout and checkout with development identity tokens enabled. Use an isolated staging database and real local-password sessions. Keep the API on HTTPS and use a private randomly generated session secret. The browser receives the publishable test ID only when checkout is enabled.

## Configuration

Set the following on the API host. See `server/.env.example` and `payment.config.js`. Never prefix credentials with `VITE_`.

| Setting | Value |
| --- | --- |
| `NODE_ENV` | `staging` on a private sandbox only |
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

Plan presentation lives in `client/src/data/pricing.js`. Change rates in the server environment under deployment change control. Missing cycles stay unavailable. No inferred discounts, automatic debits, role grants, mid-term changes or proration. After expiry the account can purchase another term. Payment history retains the plan and original amount. A receipt reference is not a tax invoice.

## Verification before any live implementation

1. Configure test auto-capture and a test webhook at `/api/billing/webhook` for `payment.captured`, `payment.failed`, `order.paid`, `refund.processed` and `refund.failed`. Keep the original JSON bytes intact. Follow [Razorpay webhook validation](https://razorpay.com/docs/webhooks/validate-test/) and [Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/).
2. Test both cycles in a browser. Check dismissal, rejection, delayed capture, closed browser, concurrent verification and replay. Confirm one term per captured order in Settings and the admin report. A signed event triggers an independent provider lookup. The API checks ownership on checkout, provider identity, order, amount and currency before transactionally updating the payment, subscription and audit log.
3. Test a full refund from a different administrator account. The request reserves a single refund attempt. Wait for provider confirmation. Reconcile ambiguous requests and extra captures against the provider dashboard before taking further action. Never automatically repeat an uncertain refund.
4. Persist test results, confirm the approved commercial terms, establish invoice and refund procedures, and review live-key isolation before implementing a live switch. No environment value alone enables live collection.

## Local regression suite

Run `node --test test/production.test.mjs` from `server` with `BQ_TEST_MONGO` pointing at a local replica set on 127.0.0.1. The suite creates and drops only its randomly named test database. It uses the real SDK with a local HTTP adapter. It never submits payments to Razorpay.
