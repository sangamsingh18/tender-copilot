import crypto from 'node:crypto';
import { billingCollection } from './payment.config.js';
import mongoose from 'mongoose';
import { billing, catalog } from './payment.config.js';
import { Payment } from '../../models/payment.model.js';
import { signed, verifyPayment } from './payment.service.js';
import { Mandate, sync } from './recurring.js';
import { provider } from './payment.provider.js';

export const BillingEvent = mongoose.model(
  'BillingEvent',
  new mongoose.Schema({
    _id: String,
    event: String,
    processedAt: Date,
  }),
  billingCollection('billingevents')
);

export async function webhook(req, res) {
  if (!catalog().configured) return res.sendStatus(503);
  if (!Buffer.isBuffer(req.body) || !signed(req.body, req.get('x-razorpay-signature'), billing.webhookSecret))
    return res.sendStatus(400);
  let event;
  try {
    event = JSON.parse(req.body.toString('utf8'));
  } catch {
    return res.sendStatus(400);
  }
  const name = event?.event;
  if (
    typeof name !== 'string' ||
    !/^(subscription\.|payment\.(pending|authorized|captured|failed)$|refund\.(created|processed|failed)$|order\.paid$)/.test(
      name
    )
  )
    return res.sendStatus(204);
  const key = crypto.createHash('sha256').update(req.body).digest('hex');
  if (await BillingEvent.exists({ _id: key })) return res.sendStatus(204);
  const { payment, subscription, refund } = event.payload || {};
  const id = payment?.entity?.id || refund?.entity?.payment_id;
  let subId = subscription?.entity?.id;
  if (!subId && !id) return res.sendStatus(400);
  if (id && (typeof id !== 'string' || !/^pay_[a-zA-Z0-9]+$/.test(id))) return res.sendStatus(400);
  if (!subId && id) {
    const order = payment?.entity?.order_id;
    const row = await Payment.findOne({
      $or: [{ razorpayPaymentId: id }, ...(typeof order === 'string' ? [{ razorpayOrderId: order }] : [])],
    });
    subId = row?.razorpaySubscriptionId;
    if (!row) {
      // A merchant may share a sandbox across apps. Ignore unrelated orders and refunds.
      const invoiceId = payment?.entity?.invoice_id;
      if (typeof invoiceId !== 'string' || !/^inv_[a-zA-Z0-9]+$/.test(invoiceId)) return res.sendStatus(204);
      const invoice = await provider((sdk) => sdk.invoices.fetch(invoiceId));
      subId = invoice.subscription_id;
      if (!subId) return res.sendStatus(204);
    }
  }
  if (subId) {
    const m = await Mandate.findOne({ remoteId: subId, keyId: billing.razorpayKeyId });
    if (m) await sync(m, id);
    else {
      const ref = subscription?.entity?.notes?.bidquiver_ref;
      if (
        typeof ref === 'string' &&
        /^[a-f0-9]{24}$/.test(ref) &&
        (await Mandate.exists({ _id: ref, remoteId: null }))
      )
        return res.sendStatus(503);
      return res.sendStatus(204);
    }
  } else if (id) {
    try {
      await verifyPayment(id);
    } catch (e) {
      if (e.status !== 404) throw e;
      return res.sendStatus(204);
    }
  }
  if (name === 'refund.failed' && refund?.entity?.id) {
    await Payment.updateOne(
      { razorpayPaymentId: id, refundId: refund.entity.id, status: 'captured', refundState: 'requested' },
      { refundState: 'failed' }
    );
  }
  await BillingEvent.updateOne(
    { _id: key },
    { $setOnInsert: { event: name, processedAt: new Date() } },
    { upsert: true }
  );
  return res.sendStatus(204);
}
