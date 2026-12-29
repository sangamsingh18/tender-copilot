import test from 'node:test';
import assert from 'node:assert/strict';
import { env } from '../src/config/env.js';
import { catalog } from '../src/services/payment/payment.config.js';

test('live checkout requires explicit production approval and the exact monthly catalog', t => {
  const old = process.env.BILLING_ALLOW_TEST_CHECKOUT;
  const production = env.isProduction;
  const dev = env.authDevMode;
  t.after(() => {
    env.isProduction = production;
    env.authDevMode = dev;
    if (old === undefined) delete process.env.BILLING_ALLOW_TEST_CHECKOUT;
    else process.env.BILLING_ALLOW_TEST_CHECKOUT = old;
  });
  const config = {
    mode: 'live', liveEnabled: true, currency: 'INR', razorpayKeyId: 'rzp_live_fixture',
    razorpayKeySecret: 'fixture', webhookSecret: 'another-fixture',
  };
  env.authDevMode = false;
  env.isProduction = false;
  process.env.BILLING_ALLOW_TEST_CHECKOUT = 'false';
  assert.equal(catalog(config).configured, false);
  env.isProduction = true;
  assert.equal(catalog(config).configured, true);
  for (const change of [
    { liveEnabled: false }, { mode: 'test' }, { razorpayKeyId: 'rzp_test_fixture' },
    { webhookSecret: 'fixture' }, { webhookSecret: '' }, { currency: 'USD' },
    { planPrices: '{"starter":{"monthly":49900},"professional":{"monthly":99900},"enterprise":{"monthly":199901}}' },
    { planPrices: '{"starter":{"monthly":49900,"yearly":100},"professional":{"monthly":99900},"enterprise":{"monthly":199900}}' },
  ]) assert.equal(catalog({ ...config, ...change }).keyId, '');
  process.env.BILLING_ALLOW_TEST_CHECKOUT = 'true';
  assert.equal(catalog(config).configured, false);
});
