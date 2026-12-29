import crypto from 'node:crypto';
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
  })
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
    const row = await Payment.findOne({ razorpayPaymentId: id });
    subId = row?.razorpaySubscriptionId;
    if (!row) {
      const pay = await provider((sdk) => sdk.payments.fetch(id));
      if (pay.invoice_id) {
        const invoice = await provider((sdk) => sdk.invoices.fetch(pay.invoice_id));
        subId = invoice.subscription_id;
      }
    }
  }
  if (subId) {
    const m = await Mandate.findOne({ remoteId: subId, keyId: billing.razorpayKeyId });
    if (m) await sync(m, id);
    else if (subscription?.entity?.notes?.bidquiver_ref) return res.sendStatus(503);
  } else if (id) {
    try {
      await verifyPayment(id);
    } catch (e) {
      if (e.status !== 404) throw e;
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
