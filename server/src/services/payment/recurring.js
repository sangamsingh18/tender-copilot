import { billingCollection } from './payment.config.js';
import mongoose from 'mongoose';
import { Payment } from '../../models/payment.model.js';
import { Subscription } from '../../models/subscription.model.js';
import { httpError } from '../../utils/http-error.js';
import { billing, catalog } from './payment.config.js';
import { provider } from './payment.provider.js';
import { resolvePlan } from './plans.js';
import { signed } from './payment.service.js';

const terminal = ['cancelled', 'expired', 'completed'];
const lifecycle = ['created', 'authenticated', 'active', 'pending', 'halted', 'paused', ...terminal];
const mandateSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.ObjectId, required: true },
    openOwner: { type: mongoose.ObjectId, unique: true, sparse: true },
    remoteId: { type: String, unique: true, sparse: true },
    plan: String,
    planId: String,
    amount: Number,
    keyId: String,
    state: String,
    revision: { type: Number, default: 0 },
  },
  { timestamps: true }
);
export const Mandate = mongoose.model('BillingMandate', mandateSchema, billingCollection('billingmandates'));

function requireMatch(ok) {
  if (!ok) throw httpError(409, 'Billing reference or amount mismatch.');
}

const asDate = (value) => (value ? new Date(value * 1000) : null);

async function recover(m) {
  if (m.keyId !== billing.razorpayKeyId || Date.now() - m.createdAt.getTime() < 60000)
    throw httpError(409, 'Setup in progress. Retry in one minute.');
  const found = await provider(async (sdk) => {
    for (let skip = 0; ; skip += 100) {
      const { items } = await sdk.subscriptions.all({
        count: 100,
        skip,
        from: Math.floor(m.createdAt.getTime() / 1000) - 300,
      });
      const match = items.find((s) => s.notes?.bidquiver_ref === String(m._id) && s.plan_id === m.planId);
      if (match || items.length < 100) return match;
    }
  });
  if (!found) {
    // Never issue a second usable mandate during the original one-hour authorisation window.
    if (Date.now() - m.createdAt.getTime() > 3900000) {
      await Mandate.updateOne({ _id: m._id, remoteId: null }, { $unset: { openOwner: 1 }, state: 'expired' });
      throw httpError(409, 'Setup expired. Please start checkout again.');
    }
    throw httpError(409, 'Awaiting provider confirmation. Retry later.');
  }
  m.remoteId = found.id;
  await m.save();
}

export async function start(owner, plan) {
  const price = await resolvePlan(plan);
  await Mandate.init();
  let m = await Mandate.findOne({ openOwner: owner });
  if (m) {
    if (!m.remoteId) await recover(m);
    const state = await sync(m);
    if (state === 'created' && m.plan === plan && m.amount === price.amount) return m.remoteId;
    if (!terminal.includes(state))
      throw httpError(409, 'Manage your existing subscription in Settings → Billing.');
  }
  await Payment.updateOne(
    { pendingKey: String(owner), status: 'created', createdAt: { $lt: new Date(Date.now() - 1800000) } },
    { $unset: { pendingKey: 1 }, status: 'cancelled' }
  );
  if (
    (await Subscription.exists({ owner, status: 'active', currentPeriodEnd: { $gt: new Date() } })) ||
    (await Payment.exists({ pendingKey: String(owner) }))
  )
    throw httpError(409, 'An existing purchase is still open.');
  try {
    m = await Mandate.create({
      owner,
      openOwner: owner,
      plan,
      amount: price.amount,
      planId: price.providerId,
      keyId: billing.razorpayKeyId,
      state: 'creating',
    });
  } catch (e) {
    if (e.code === 11000) throw httpError(409, 'Checkout already in progress.');
    throw e;
  }
  if (
    (await Payment.exists({ pendingKey: String(owner) })) ||
    (await Subscription.exists({ owner, status: 'active', currentPeriodEnd: { $gt: new Date() } }))
  ) {
    await Mandate.updateOne({ _id: m._id }, { $unset: { openOwner: 1 }, state: 'cancelled' });
    throw httpError(409, 'Another purchase is open.');
  }
  // A timed-out create can still succeed remotely. Recover by unique notes, never blindly reissue.
  const remote = await provider((sdk) =>
    sdk.subscriptions.create({
      plan_id: m.planId,
      total_count: 12,
      quantity: 1,
      customer_notify: 0,
      expire_by: Math.floor(Date.now() / 1000) + 3600,
      notes: { bidquiver_ref: String(m._id) },
    })
  );
  requireMatch(/^sub_[a-zA-Z0-9]+$/.test(remote.id) && remote.plan_id === m.planId);
  m.remoteId = remote.id;
  await m.save();
  await sync(m);
  return remote.id;
}

export async function owned(owner) {
  const m = await Mandate.findOne({ openOwner: owner, keyId: billing.razorpayKeyId });
  if (!m?.remoteId) throw httpError(404, 'No open subscription found.');
  return m;
}

export async function verify(owner, body) {
  const { razorpay_subscription_id: sub, razorpay_payment_id: id, razorpay_signature: signature } = body;
  if (typeof id !== 'string' || !/^pay_[a-zA-Z0-9]+$/.test(id)) throw httpError(400, 'Invalid payment.');
  const m = await owned(owner);
  if (sub !== m.remoteId || !signed(id + '|' + m.remoteId, signature, billing.razorpayKeySecret))
    throw httpError(400, 'Invalid subscription signature.');
  let state;
  try {
    state = await sync(m, id, true);
  } catch (error) {
    // A signed webhook may have committed between our provider fetch and write.
    if (error.code !== 'MANDATE_CHANGED') throw error;
    const fresh = await owned(owner);
    requireMatch(fresh.remoteId === sub && fresh._id.equals(m._id));
    state = await sync(fresh, id, true);
  }
  if (
    state === 'active' &&
    !(await Payment.exists({ owner, razorpaySubscriptionId: sub, razorpayPaymentId: id, status: 'captured' }))
  )
    return 'pending';
  return state;
}

export async function cancel(owner) {
  const m = await owned(owner);
  await provider((sdk) => sdk.subscriptions.cancel(m.remoteId, false));
  return sync(m);
}

export async function sync(m, paymentId, fromCheckout = false) {
  requireMatch(m.keyId === billing.razorpayKeyId && catalog().configured);
  const sub = await provider((sdk) => sdk.subscriptions.fetch(m.remoteId));
  requireMatch(
    sub.id === m.remoteId &&
      sub.plan_id === m.planId &&
      lifecycle.includes(sub.status) &&
      Number(sub.quantity) === 1
  );
  let pay;
  if (paymentId) {
    requireMatch(/^pay_[a-zA-Z0-9]+$/.test(paymentId));
    pay = await provider((sdk) => sdk.payments.fetch(paymentId));
    requireMatch(
      pay.id === paymentId &&
        pay.order_id &&
        pay.currency === 'INR' &&
        Number(pay.amount) === m.amount &&
        ['authorized', 'captured', 'failed', 'refunded', 'created', 'pending'].includes(pay.status)
    );
    // Checkout binds the IDs by HMAC. For webhooks the caller binds them using
    // the signed subscription entity or an independently fetched invoice.
    if (fromCheckout && !['captured', 'authorized'].includes(pay.status))
      throw httpError(409, 'Payment not confirmed.');
  }
  const state = sub.status;
  if (fromCheckout && (terminal.includes(state) || ['halted', 'paused'].includes(state)))
    throw httpError(409, 'Subscription is not active.');
  if (state === 'active') requireMatch(sub.current_end > sub.current_start && sub.current_start > 0);
  return mongoose.connection.transaction(async (session) => {
    const wasOpen = !!m.openOwner;
    const lock = await Mandate.updateOne(
      { _id: m._id, revision: m.revision },
      {
        $inc: { revision: 1 },
        $set: { state },
        ...(terminal.includes(state) ? { $unset: { openOwner: 1 } } : {}),
      },
      { session }
    );
    if (!lock.modifiedCount) {
      const conflict = httpError(409, 'Billing changed. Refresh billing.');
      conflict.code = 'MANDATE_CHANGED';
      throw conflict;
    }
    let payment;
    if (pay) {
      const refunded = Number(pay.amount_refunded || 0);
      requireMatch(
        Number.isSafeInteger(refunded) &&
          refunded >= 0 &&
          refunded <= m.amount &&
          (pay.status !== 'refunded' || refunded === m.amount)
      );
      payment = await Payment.findOne({ razorpayOrderId: pay.order_id }).session(session);
      if (payment)
        requireMatch(payment.owner.equals(m.owner) && payment.razorpaySubscriptionId === m.remoteId);
      else
        payment = new Payment({
          owner: m.owner,
          plan: m.plan,
          billingCycle: 'monthly',
          amount: m.amount,
          razorpayOrderId: pay.order_id,
          razorpaySubscriptionId: m.remoteId,
          metadata: { receipt: pay.id },
        });
      if (
        payment.status !== 'refunded' &&
        refunded >= payment.refundedAmount &&
        (payment.status !== 'captured' || ['captured', 'refunded'].includes(pay.status))
      ) {
        if (payment.status === 'captured') requireMatch(payment.razorpayPaymentId === pay.id);
        payment.status = refunded === m.amount ? 'refunded' : pay.status;
        payment.razorpayPaymentId = pay.id;
        payment.method = pay.method;
        payment.invoiceId = pay.invoice_id;
        payment.refundedAmount = refunded;
        if (refunded) payment.refundState = refunded === m.amount ? 'processed' : 'partial';
        if (['captured', 'refunded'].includes(payment.status))
          payment.capturedAt ||= asDate(pay.created_at) || new Date();
        await payment.save({ session });
      }
    }
    if (!wasOpen) return state; // Historical refunds must not replace a newer plan.
    const current = await Subscription.findOne({ owner: m.owner }).session(session);
    const same = current?.razorpaySubscriptionId === m.remoteId;
    const latest =
      payment?.status === 'captured' && (!sub.current_start || pay.created_at >= sub.current_start - 300);
    // A provider mandate can be active before the first charge is captured.
    const samePeriod = same && current.currentPeriodStart?.getTime() === sub.current_start * 1000;
    const refundedCurrent = payment?.status === 'refunded' && current?.lastPaymentId?.equals(payment._id);
    const retainCapture = samePeriod && current.lastPaymentId && !refundedCurrent;
    const changes = {
      plan: m.plan,
      billingCycle: 'monthly',
      status: state === 'active' && !latest && !retainCapture ? 'pending' : state,
      razorpaySubscriptionId: m.remoteId,
      currentPeriodStart: asDate(sub.current_start),
      currentPeriodEnd: asDate(sub.current_end),
      nextChargeAt: terminal.includes(state) ? null : asDate(sub.charge_at),
    };
    if (latest || !retainCapture) {
      changes.lastPaymentId = latest ? payment._id : null;
      changes.razorpayPaymentId = latest ? payment.razorpayPaymentId : '';
    }
    await Subscription.updateOne(
      { owner: m.owner },
      { $set: changes },
      { session, upsert: true, runValidators: true }
    );
    return changes.status;
  });
}
