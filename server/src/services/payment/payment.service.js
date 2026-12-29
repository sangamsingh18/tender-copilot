import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Payment } from '../../models/payment.model.js';
import { Subscription } from '../../models/subscription.model.js';
import { ActivityLog } from '../../models/activity-log.model.js';
import { httpError } from '../../utils/http-error.js';
import { billing, catalog, plans, cycles } from './payment.config.js';
import { provider } from './payment.provider.js';

export function signed(bytes, signature, secret) {
  if (!secret || !bytes || typeof signature !== 'string' || !/^[a-f0-9]{64}$/.test(signature)) return false;
  const digest = crypto.createHmac('sha256', secret).update(bytes).digest();
  return crypto.timingSafeEqual(digest, Buffer.from(signature, 'hex'));
}

export function periodEnd(start, cycle) {
  const end = new Date(start);
  const day = end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + (cycle === 'yearly' ? 12 : 1));
  const last = new Date(end);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  end.setUTCDate(Math.min(day, last.getUTCDate()));
  return end;
}

export async function orderFor(owner, { plan, billingCycle }) {
  if (!plans.includes(plan) || !cycles.includes(billingCycle)) throw httpError(400, 'Invalid plan or cycle.');
  const { prices, currency, configured } = catalog();
  const amount = prices[plan]?.[billingCycle];
  if (!configured || !amount) throw httpError(409, 'Checkout unavailable for this plan.');
  if (await mongoose.model('BillingMandate').exists({ openOwner: owner }))
    throw httpError(409, 'Use monthly subscriptions or manage your open checkout.');
  if (await Subscription.exists({ owner, status: 'active', currentPeriodEnd: { $gt: new Date() } })) {
    throw httpError(409, 'Renew after the current term ends.');
  }
  const pendingKey = String(owner);
  let order = await Payment.findOne({ pendingKey });
  if (
    order &&
    (order.plan !== plan ||
      order.billingCycle !== billingCycle ||
      order.amount !== amount ||
      order.metadata?.keyId !== billing.razorpayKeyId ||
      Date.now() - order.createdAt.getTime() > 1800000)
  ) {
    await Payment.updateOne(
      { _id: order._id, status: 'created' },
      { $unset: { pendingKey: 1 }, status: 'cancelled' }
    );
    order = null;
  }
  if (order && order.status !== 'created') throw httpError(409, 'Payment awaiting confirmation.');
  if (order) return order;
  const receipt = 'bq_' + crypto.randomUUID();
  const remote = await provider((sdk) =>
    sdk.orders.create({ amount, currency, receipt, notes: { plan, billingCycle } })
  );
  if (!remote.id || Number(remote.amount) !== amount || remote.currency !== currency)
    throw httpError(502, 'Invalid provider order');
  try {
    const saved = await Payment.create({
      owner,
      plan,
      billingCycle,
      amount,
      currency,
      pendingKey,
      razorpayOrderId: remote.id,
      metadata: { receipt, keyId: billing.razorpayKeyId },
    });
    if (await mongoose.model('BillingMandate').exists({ openOwner: owner })) {
      await Payment.updateOne(
        { _id: saved._id, status: 'created' },
        { $unset: { pendingKey: 1 }, status: 'cancelled' }
      );
      throw httpError(409, 'Subscription checkout already in progress.');
    }
    return saved;
  } catch (error) {
    if (error.code === 11000) throw httpError(409, 'Another checkout is open. Retry to resume.');
    throw error;
  }
}

// Both checkout and signed webhooks reconcile against an independent provider read.
export async function reconcile(remote, owner) {
  if (!remote?.id || !remote.order_id) throw httpError(400, 'Missing payment identity');
  return mongoose.connection.transaction(async (session) => {
    const payment = await Payment.findOne({
      razorpayOrderId: remote.order_id,
      ...(owner ? { owner } : {}),
    }).session(session);
    if (!payment || payment.metadata?.keyId !== billing.razorpayKeyId)
      throw httpError(404, 'Order not found.');
    if (remote.currency !== payment.currency || Number(remote.amount) !== payment.amount)
      throw httpError(409, 'Payment amount mismatch.');
    const subscription = await Subscription.findOne({ owner: payment.owner }).session(session);
    const result = () => ({
      payment: payment.toPublicJSON(),
      subscription: subscription?.toPublicJSON() ?? null,
    });
    if (payment.razorpaySubscriptionId) throw httpError(409, 'Use subscription verification.');
    if (payment.status === 'refunded' || (payment.status === 'captured' && remote.status === 'failed'))
      return result();
    if (payment.razorpayPaymentId && payment.razorpayPaymentId !== remote.id)
      throw httpError(409, 'Payment identity mismatch.');
    let active = subscription;
    if (['pending', 'created', 'authorized'].includes(remote.status)) {
      if (['created', 'pending', 'authorized'].includes(payment.status)) {
        payment.status = remote.status;
        await payment.save({ session });
      }
      return result();
    }
    if (remote.status === 'failed') {
      if (payment.status === 'failed') return result();
      payment.status = 'failed';
      payment.failureReason = 'Payment failed';
    } else if (remote.status === 'refunded' || remote.status === 'captured') {
      const refunded = Number(remote.amount_refunded || 0);
      if (
        !Number.isSafeInteger(refunded) ||
        refunded < 0 ||
        refunded > payment.amount ||
        (remote.status === 'refunded' && refunded !== payment.amount)
      )
        throw httpError(409, 'Invalid refund total.');
      if (payment.status === 'captured' && refunded <= payment.refundedAmount) return result();
      payment.razorpayPaymentId = remote.id;
      payment.method = remote.method;
      payment.invoiceId = remote.invoice_id;
      payment.failureReason = '';
      payment.refundedAmount = refunded;
      if (refunded) payment.refundState = refunded === payment.amount ? 'processed' : 'partial';
      if (refunded === payment.amount) {
        payment.status = 'refunded';
        if (subscription?.lastPaymentId?.equals(payment._id)) {
          subscription.status = 'cancelled';
          await subscription.save({ session });
        }
      } else if (payment.status !== 'captured') {
        payment.status = 'captured';
        payment.capturedAt = new Date();
        active = subscription || new Subscription({ owner: payment.owner });
        // A late capture for a second checkout needs review, never overwrite an active term.
        if (
          (await mongoose.model('BillingMandate').exists({ openOwner: payment.owner }).session(session)) ||
          (subscription?.status === 'active' && subscription.currentPeriodEnd > payment.capturedAt)
        ) {
          payment.failureReason = 'Additional capture requires refund review';
        } else {
          Object.assign(active, {
            razorpaySubscriptionId: undefined,
            nextChargeAt: null,
            plan: payment.plan,
            billingCycle: payment.billingCycle,
            status: 'active',
            currentPeriodStart: payment.capturedAt,
            currentPeriodEnd: periodEnd(payment.capturedAt, payment.billingCycle),
            lastPaymentId: payment._id,
            razorpayPaymentId: remote.id,
          });
          await active.save({ session });
        }
      }
    } else throw httpError(409, 'Payment awaiting capture.');
    payment.pendingKey = undefined;
    await payment.save({ session });
    await ActivityLog.create(
      [
        {
          action: 'payment.' + payment.status,
          entityType: 'payment',
          entityId: String(payment._id),
          description: payment.failureReason || payment.refundState || payment.plan,
        },
      ],
      { session }
    );
    return { payment: payment.toPublicJSON(), subscription: active?.toPublicJSON() ?? null };
  });
}

export async function verifyPayment(id, orderId, owner) {
  if (!/^pay_[a-zA-Z0-9]+$/.test(id)) throw httpError(400, 'Invalid payment ID.');
  const remote = await provider((sdk) => sdk.payments.fetch(id));
  if (remote.id !== id || (orderId && remote.order_id !== orderId))
    throw httpError(409, 'Payment identity mismatch.');
  return reconcile(remote, owner);
}
