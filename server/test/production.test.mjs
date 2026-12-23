import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { catalog, billing } from '../src/services/payment/payment.config.js';
import { signed, periodEnd, reconcile } from '../src/services/payment/payment.service.js';
import { provider } from '../src/services/payment/payment.provider.js';
import { Payment } from '../src/models/payment.model.js';
import { User } from '../src/models/user.model.js';
import { Subscription } from '../src/models/subscription.model.js';
import { dbState } from '../src/config/db.js';
import { allowedOrigins, env } from '../src/config/env.js';
import app from '../src/app.js';

const mac = (value, key) => crypto.createHmac('sha256', key).update(value).digest('hex');

test('raw body signature, malformed inputs and changed bytes', () => {
  const raw = Buffer.from('{ "event": "payment.captured" }');
  const signature = mac(raw, 'test');
  assert.ok(signed(raw, signature, 'test'));
  for (const invalid of [null, '', signature + '0', signature.toUpperCase()])
    assert.equal(signed(raw, invalid, 'test'), false);
  assert.equal(signed(JSON.stringify(JSON.parse(raw)), signature, 'test'), false);
});

test('calendar renewal and plan validation', () => {
  assert.equal(periodEnd(new Date('2024-01-31Z'), 'monthly').toISOString().slice(0, 10), '2024-02-29');
  assert.equal(periodEnd(new Date('2024-02-29Z'), 'yearly').toISOString().slice(0, 10), '2025-02-28');
  const config = catalog({
    planPrices: '{"starter":{"monthly":123,"yearly":1.2},"other":{"monthly":1}}',
    currency: 'INR',
    razorpayKeyId: 'rzp_live_blocked',
    razorpayKeySecret: 'test',
    webhookSecret: 'test',
  });
  assert.deepEqual(config.prices, { starter: { monthly: 123 } });
  assert.equal(config.configured, false);
});

test('isolated API, avatar persistence, RBAC and Razorpay SDK with local transport', async (t) => {
  const uri = process.env.BQ_TEST_MONGO;
  assert.match(uri || '', /^mongodb:\/\/127\.0\.0\.1:\d+\//, 'Set BQ_TEST_MONGO to a local test replica set');
  assert.equal(env.isProduction, false);
  const dbName = 'bq_test_' + crypto.randomUUID().replaceAll('-', '');
  await mongoose.connect(uri, { dbName });
  dbState.connected = true;
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(async () => {
    server.close();
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await Promise.all([User.init(), Payment.init(), Subscription.init()]);
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const call = async (path, token, body, method = body ? 'POST' : 'GET', extra = {}) => {
    const form = body instanceof FormData;
    return fetch(base + path, {
      method,
      headers: {
        ...(token ? { authorization: 'Bearer ' + token } : {}),
        ...(!form ? { 'Content-Type': 'application/json' } : {}),
        ...extra,
      },
      body: form ? body : JSON.stringify(body),
    });
  };
  const account = { name: 'Test User', email: 'test@example.test', password: crypto.randomUUID() };
  const primary = 'https://www.bidquiver.cv';
  const alias = 'https://tender-copilot-woad.vercel.app';
  assert.deepEqual(allowedOrigins(primary, false), [primary]);
  assert.deepEqual(allowedOrigins('https://other.example', true), ['https://other.example']);
  env.clientUrls = allowedOrigins(primary + '/', true);
  for (const origin of [primary, alias, alias + '.example', 'https://preview.vercel.app']) {
    const reply = await call('/auth/login', null, undefined, 'OPTIONS', {
      Origin: origin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,content-type',
    });
    const allowed = [primary, alias].includes(origin);
    if (allowed) assert.equal(reply.status, 204);
    assert.equal(reply.headers.get('access-control-allow-origin'), allowed ? origin : null);
  }
  env.authDevMode = false;
  env.adminEmails = ['reserved@example.test'];
  assert.equal((await call('/auth/register', null, { ...account, email: env.adminEmails[0] })).status, 409);
  await User.create({ email: 'legacy@example.test', role: 'admin' });
  assert.equal(
    (await call('/auth/register', null, { ...account, email: 'legacy@example.test' })).status,
    409
  );
  const { user, token } = await (await call('/auth/register', null, account)).json();
  assert.equal(user.role, 'user');
  assert.equal((await call('/admin/billing', token)).status, 403);
  assert.equal((await call('/profile/photo', null, new FormData())).status, 401);
  const upload = async (bytes) => {
    const form = new FormData();
    form.append('photo', new Blob([bytes], { type: 'image/png' }), 'photo.png');
    return call('/profile/photo', token, form);
  };
  assert.equal((await upload(Buffer.from('broken'))).status, 400);
  assert.equal((await upload(Buffer.alloc(2200000))).status, 413);
  const png = await sharp({ create: { width: 32, height: 48, channels: 3, background: 'blue' } })
    .png()
    .toBuffer();
  const first = (await (await upload(png)).json()).user.photoURL;
  const second = (await (await upload(png)).json()).user.photoURL;
  assert.notEqual(first, second);
  assert.equal((await fetch(base.slice(0, -4) + first)).status, 404);
  const image = await fetch(base.slice(0, -4) + second);
  assert.equal(image.headers.get('cross-origin-resource-policy'), 'cross-origin');
  assert.equal((await sharp(Buffer.from(await image.arrayBuffer())).metadata()).width, 512);
  const login = await (await call('/auth/login', null, account)).json();
  assert.equal(login.user.photoURL, second);
  assert.equal((await call('/profile/photo', login.token, undefined, 'DELETE')).status, 200);
  assert.equal((await fetch(base.slice(0, -4) + second)).status, 404);
  assert.ok(!(await User.findById(user.id).select('avatarBytes')).avatarBytes);
  Object.assign(billing, {
    currency: 'INR',
    razorpayKeyId: 'rzp_test_local',
    razorpayKeySecret: 'unit',
    webhookSecret: 'hook',
    planPrices: '{"professional":{"monthly":12345}}',
    refundsEnabled: true,
  });
  const remote = {
    id: 'pay_fixture',
    order_id: 'order_fixture',
    amount: 12345,
    currency: 'INR',
    status: 'captured',
    method: 'upi',
  };
  let orders = 0;
  await provider(async (sdk) => {
    sdk.api.rq.defaults.adapter = async (req) => {
      if (req.url.endsWith('/orders')) {
        orders++;
        return { data: { ...JSON.parse(req.data), id: remote.order_id } };
      }
      if (req.url.endsWith('/refund')) return { data: { id: 'rfnd_fixture' } };
      return { data: remote };
    };
  });
  const plan = { plan: 'professional', billingCycle: 'monthly', amount: 1 };
  const create = () => call('/billing/create-order', token, plan);
  assert.equal((await (await create()).json()).amount, remote.amount);
  await create();
  assert.equal(orders, 1);
  const verification = {
    razorpay_order_id: remote.order_id,
    razorpay_payment_id: remote.id,
    razorpay_signature: mac(remote.order_id + '|' + remote.id, 'unit'),
  };
  assert.equal(
    (await call('/billing/verify', token, { ...verification, razorpay_signature: 'bad' })).status,
    400
  );
  await assert.rejects(reconcile({ ...remote, amount: 2 }), /amount mismatch/);
  await assert.rejects(reconcile({ ...remote, currency: 'USD' }), /amount mismatch/);
  const event = { event: 'payment.captured', payload: { payment: { entity: remote } } };
  const notify = () =>
    call('/billing/webhook', null, event, 'POST', {
      'x-razorpay-signature': mac(JSON.stringify(event), 'hook'),
    });
  assert.equal((await call('/billing/webhook', null, event)).status, 400);
  assert.equal((await call('/billing/verify', token, verification)).status, 200);
  const before = await Subscription.findOne();
  assert.equal((await notify()).status, 204);
  assert.equal((await create()).status, 409);
  await reconcile({ ...remote, status: 'failed' });
  assert.equal(+(await Subscription.findOne()).currentPeriodEnd, +before.currentPeriodEnd);
  const admin = await (
    await call('/auth/register', null, { ...account, email: 'operator@example.test' })
  ).json();
  await User.updateOne({ _id: admin.user.id }, { role: 'admin' });
  const report = await (await call('/admin/billing?search=test', admin.token)).json();
  assert.equal(report.summary[0].net, 12345);
  assert.equal(report.items[0].email, account.email);
  const refundPath = '/admin/billing/' + report.items[0].id + '/refund';
  assert.equal((await call(refundPath, token, {})).status, 403);
  assert.equal((await call(refundPath, admin.token, {})).status, 202);
  assert.equal((await call(refundPath, admin.token, {})).status, 409);
  await reconcile({ ...remote, status: 'refunded', amount_refunded: remote.amount });
  await notify();
  assert.equal((await Subscription.findOne()).status, 'cancelled');
  assert.equal((await Payment.findOne()).status, 'refunded');
  assert.equal(
    (await call('/admin/users/' + user.id + '/status', admin.token, { status: 'disabled' }, 'PATCH')).status,
    200
  );
  assert.equal((await call('/auth/me', token)).status, 401);
});
