import { billing, catalog } from './payment.config.js';
import { Payment } from '../../models/payment.model.js';
import { signed, verifyPayment } from './payment.service.js';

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
  if (
    ['payment.captured', 'payment.failed', 'order.paid', 'refund.processed', 'refund.failed'].includes(
      event?.event
    )
  ) {
    const id = event.payload?.payment?.entity?.id || event.payload?.refund?.entity?.payment_id;
    if (!id) return res.sendStatus(400);
    await verifyPayment(id);
    if (event.event === 'refund.failed' && event.payload.refund?.entity?.id) {
      await Payment.updateOne(
        {
          razorpayPaymentId: id,
          refundId: event.payload.refund.entity.id,
          status: 'captured',
          refundState: 'requested',
        },
        { refundState: 'failed' }
      );
    }
  }
  res.sendStatus(204);
}
