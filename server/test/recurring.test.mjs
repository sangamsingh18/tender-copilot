import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { Mandate } from '../src/services/payment/recurring.js';
import app from '../src/app.js';
import { dbState } from '../src/config/db.js';
import { billing } from '../src/services/payment/payment.config.js';
import { provider } from '../src/services/payment/payment.provider.js';
import { BillingEvent } from '../src/services/payment/payment.webhook.js';
import { Subscription } from '../src/models/subscription.model.js';
import { Payment } from '../src/models/payment.model.js';

test('Monthly subscription checkout and signed lifecycle against a local replica set', async (t) => {
  const uri = process.env.BQ_TEST_MONGO;
  assert.match(uri || '', /^mongodb:\/\/127\.0\.0\.1:\d+\//);
  const dbName = 'bq_recurring_' + crypto.randomUUID().replaceAll('-', '');
  await mongoose.connect(uri, { dbName });
  dbState.connected = true;
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  t.after(async () => {
    server.close();
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  Object.assign(billing, {
    razorpayKeyId: 'rzp_test_local',
    razorpayKeySecret: 'unit',
    webhookSecret: 'hook',
    planPrices: '',
  });
  let token;
  const call = (path, body, headers = {}) =>
    fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { authorization: 'Bearer ' + token } : {}),
        ...headers,
      },
      body: JSON.stringify(body),
    });
  const register = async () =>
    (
      await (
        await call('auth/register', {
          name: 'Test User',
          email: crypto.randomUUID() + '@example.test',
          password: crypto.randomUUID(),
        })
      ).json()
    ).token;
  token = await register();
  const first = token;
  assert.ok(token);
  const oldFlag = process.env.BILLING_ALLOW_TEST_CHECKOUT;
  try {
    env.isProduction = true;
    process.env.BILLING_ALLOW_TEST_CHECKOUT = 'true';
    const config = await (await call('billing/config')).json();
    assert.equal(config.configured, false);
    assert.equal(config.keyId, '');
    for (const route of ['subscriptions', 'create-order'])
      assert.equal((await call('billing/' + route, { plan: 'starter', billingCycle: 'monthly' })).status, 403);
  } finally {
    env.isProduction = false;
    if (oldFlag === undefined) delete process.env.BILLING_ALLOW_TEST_CHECKOUT;
    else process.env.BILLING_ALLOW_TEST_CHECKOUT = oldFlag;
  }
  let simulateWebhook = false;
  let sub,
    payment,
    created = 0;
  const now = Math.floor(Date.now() / 1000);
  await provider(async (sdk) => {
    sdk.api.rq.defaults.adapter = async (req) => {
      const data = JSON.parse(req.data || '{}');
      if (req.url.endsWith('/plans'))
        return { data: req.method === 'get' ? { items: [] } : { ...data, id: 'plan_' + data.item.amount } };
      if (req.url.endsWith('/subscriptions')) {
        sub = { ...data, id: 'sub_' + ++created, status: 'created' };
        return { data: sub };
      }
      if (req.url.endsWith('/cancel')) sub.status = 'cancelled';
      if (simulateWebhook && req.url.includes('/payments/')) {
        simulateWebhook = false;
        await Mandate.updateOne({ remoteId: sub.id }, { $inc: { revision: 1 } });
      }
      if (req.url.includes('/payments/')) return { data: payment };
      return { data: sub };
    };
  });
  const mac = (body, key) => crypto.createHmac('sha256', key).update(body).digest('hex');
  const notify = async (event, pay) => {
    const body = {
      event,
      payload: { subscription: { entity: sub }, ...(pay ? { payment: { entity: pay } } : {}) },
    };
    const res = await call('billing/webhook', body, {
      'x-razorpay-signature': mac(JSON.stringify(body), 'hook'),
    });
    assert.equal(res.status, 204, event);
  };
  const unrelated = {
    event: 'payment.captured',
    payload: { payment: { entity: { id: 'pay_other', order_id: 'order_other' } } },
  };
  assert.equal(
    (
      await call('billing/webhook', unrelated, {
        'x-razorpay-signature': mac(JSON.stringify(unrelated), 'hook'),
      })
    ).status,
    204
  );
  assert.equal(await BillingEvent.countDocuments(), 0);
  const create = (plan) => call('billing/subscriptions', { plan, amount: 1 });
  assert.equal((await create('other')).status, 409);
  assert.equal((await create('starter')).status, 201);
  assert.equal((await create('starter')).status, 201);
  assert.equal(created, 1);
  assert.equal(sub.plan_id, 'plan_49900');
  assert.equal((await create('professional')).status, 409);
  payment = {
    id: 'pay_1',
    order_id: 'order_1',
    currency: 'INR',
    amount: 49900,
    status: 'captured',
    created_at: now,
  };
  const verify = (signature) =>
    call('billing/subscriptions/verify', {
      razorpay_payment_id: payment.id,
      razorpay_subscription_id: sub.id,
      razorpay_signature: signature,
    });
  assert.equal((await verify('bad')).status, 400);
  Object.assign(sub, {
    status: 'active',
    current_start: now,
    current_end: now + 2592000,
    charge_at: now + 2592000,
  });
  const sig = mac('pay_1|sub_1', 'unit');
  payment.amount = 1;
  assert.equal((await verify(sig)).status, 409);
  payment.amount = 49900;
  payment.status = 'authorized';
  const accountStatus = async () => (await (await call('billing/subscription')).json()).subscription.status;
  assert.equal((await (await verify(sig)).json()).status, 'pending');
  assert.equal(await accountStatus(), 'pending');
  assert.equal((await call('billing/payments/' + (await Payment.findOne()).id + '/receipt')).status, 404);
  payment.status = 'captured';
  simulateWebhook = true;
  assert.equal((await verify(sig)).status, 200);
  assert.equal(simulateWebhook, false);
  assert.equal(await Payment.countDocuments(), 1);
  assert.equal(await accountStatus(), 'active');
  const p = await Payment.findOne();
  const receipt = await call('billing/payments/' + p.id + '/receipt');
  assert.equal(receipt.status, 200);
  assert.match(receipt.headers.get('content-type'), /^application\/pdf/);
  assert.match(receipt.headers.get('content-disposition'), /attachment.*\.pdf/);
  assert.equal(Buffer.from(await receipt.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
  token = await register();
  assert.ok(token);
  assert.equal((await verify(sig)).status, 404);
  assert.equal((await call('billing/payments/' + p.id + '/receipt')).status, 404);
  token = first;
  await notify('subscription.charged', payment);
  await notify('subscription.charged', payment);
  assert.equal(await BillingEvent.countDocuments(), 1);
  assert.equal(await Payment.countDocuments(), 1);
  sub.status = 'pending';
  payment = { ...payment, id: 'pay_2', order_id: 'order_2', status: 'failed' };
  await notify('payment.failed', payment);
  assert.equal((await Subscription.findOne()).status, 'pending');
  assert.equal((await Payment.findOne({ razorpayOrderId: 'order_2' })).status, 'failed');
  payment = { ...payment, id: 'pay_3', status: 'authorized', created_at: sub.current_end };
  await notify('payment.authorized', payment);
  sub.current_start = sub.current_end;
  sub.current_end += 2592000;
  sub.status = 'active';
  payment.status = 'captured';
  await notify('subscription.charged', payment);
  assert.equal(+(await Subscription.findOne()).currentPeriodEnd, sub.current_end * 1000);
  assert.equal(await Payment.countDocuments(), 2);
  payment.status = 'refunded';
  payment.amount_refunded = 49900;
  await notify('refund.processed', payment);
  const refundedPayment = await Payment.findOne({ razorpayPaymentId: payment.id });
  const refunded = await call('billing/payments/' + refundedPayment.id + '/receipt');
  assert.equal(refunded.status, 200);
  assert.match(refunded.headers.get('content-type'), /^application\/pdf/);
  assert.equal(await accountStatus(), 'pending');
  assert.equal((await Payment.findOne({ razorpayPaymentId: 'pay_3' })).status, 'refunded');
  assert.equal((await call('billing/subscriptions/cancel', {})).status, 200);
  assert.equal((await Subscription.findOne()).status, 'cancelled');
  assert.equal((await create('professional')).status, 201);
  assert.equal(sub.plan_id, 'plan_99900');
  sub.status = 'expired';
  await notify('subscription.expired');
  assert.equal((await Subscription.findOne()).status, 'expired');
  assert.equal((await create('enterprise')).status, 201);
  assert.equal(sub.plan_id, 'plan_199900');
});
