import { env } from '../config/env.js';
import { receiptPdf } from '../services/payment/receipt.js';
import { start, verify, cancel, owned, sync } from '../services/payment/recurring.js';
import { Router } from 'express';
import { userLimit } from '../middleware/rate-limit.js';
import { requireAuth } from '../middleware/auth.js';
import { Payment } from '../models/payment.model.js';
import { Subscription } from '../models/subscription.model.js';
import { asyncHandler } from '../utils/async-handler.js';
import { httpError } from '../utils/http-error.js';
import { billing, catalog } from '../services/payment/payment.config.js';
import { orderFor, signed, verifyPayment } from '../services/payment/payment.service.js';

const router = Router();
const billingLimit = userLimit('checkout', 12);
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
// Retain webhook processing, cancellation and history for old sandbox mandates.
function checkoutEnabled() {
  return catalog().configured && (!env.isProduction || billing.mode === 'live');
}
router.get('/config', (req, res) => {
  const { mode, prices, currency, keyId } = catalog();
  const configured = checkoutEnabled();
  res.json({ mode, prices, currency, configured, recurring: configured, keyId: configured ? keyId : '' });
});
router.use(requireAuth);
router.post(['/subscriptions', '/create-order'], (req, res, next) => {
  if (!checkoutEnabled()) throw httpError(403, 'Checkout is unavailable. Do not scan a payment QR code.');
  next();
});
router.post('/subscriptions', billingLimit, async (req, res) => {
  if (req.body?.billingCycle != null && req.body.billingCycle !== 'monthly')
    throw httpError(400, 'Monthly only.');
  if (billing.mode === 'live' && (req.body?.mode !== 'live' ||
      req.body.billingCycle !== 'monthly' || req.body.amount !== catalog().prices[req.body.plan]?.monthly ||
      req.body.maxCharges !== 12 || !Number.isSafeInteger(req.body.amount)))
    throw httpError(409, 'Review the current monthly price and confirm live checkout.');
  const subscriptionId = await start(req.user._id, req.body?.plan);
  res.status(201).json({ subscriptionId, keyId: billing.razorpayKeyId });
});
router.post('/subscriptions/verify', billingLimit, async (req, res) => {
  res.json({ status: await verify(req.user._id, req.body || {}) });
});
router.post('/subscriptions/cancel', billingLimit, async (req, res) => {
  res.json({ status: await cancel(req.user._id) });
});
router.post('/subscriptions/refresh', billingLimit, async (req, res) => {
  res.json({ status: await sync(await owned(req.user._id)) });
});
router.get('/payments/:id/receipt', async (req, res) => {
  if (!/^[a-f0-9]{24}$/.test(req.params.id)) throw httpError(400, 'Invalid receipt.');
  const p = await Payment.findOne({
    _id: req.params.id,
    owner: req.user._id,
    status: { $in: ['captured', 'refunded'] },
  });
  if (!p) throw httpError(404, 'Receipt not found.');
  const pdf = await receiptPdf(p, req.user);
  res.attachment('BidQuiver-Receipt-' + p.id + '.pdf').type('application/pdf').send(pdf);
});

router.post('/create-order', billingLimit, async (req, res) => {
  if (billing.mode === 'live') throw httpError(409, 'Monthly subscriptions only.');
  const order = await orderFor(req.user._id, req.body || {});
  res.status(201).json({
    keyId: billing.razorpayKeyId,
    orderId: order.razorpayOrderId,
    amount: order.amount,
    currency: order.currency,
    plan: order.plan,
    billingCycle: order.billingCycle,
    paymentId: order.id,
  });
});
router.post('/cancel', async (req, res) => {
  if (typeof req.body?.orderId !== 'string' || !/^order_[a-zA-Z0-9]+$/.test(req.body.orderId))
    throw httpError(400, 'Invalid order.');
  await Payment.updateOne(
    { owner: req.user._id, razorpayOrderId: String(req.body?.orderId), status: 'created' },
    { status: 'cancelled', $unset: { pendingKey: 1 } }
  );
  res.sendStatus(204);
});
router.post('/verify', billingLimit, async (req, res) => {
  const { razorpay_order_id: order, razorpay_payment_id: id, razorpay_signature: signature } = req.body || {};
  if (
    typeof order !== 'string' ||
    !/^order_[a-zA-Z0-9]+$/.test(order) ||
    typeof id !== 'string' ||
    !signed(order + '|' + id, signature, billing.razorpayKeySecret)
  )
    throw httpError(400, 'Payment verification failed.');
  if (!(await Payment.exists({ owner: req.user._id, razorpayOrderId: order })))
    throw httpError(404, 'Unknown order.');
  const result = await verifyPayment(id, order, req.user._id);
  if (
    result.payment.status !== 'captured' ||
    result.payment.failureReason ||
    result.subscription?.status !== 'active'
  )
    throw httpError(409, 'No active payment for this order.');
  res.json(result);
});

router.get(
  '/payments',
  asyncHandler(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const payments = await Payment.find({ owner: req.user._id }).sort({ createdAt: -1 }).limit(50);
    res.json({ mode: billing.mode, payments: payments.map((p) => p.toPublicJSON()) });
  })
);

router.get(
  '/subscription',
  asyncHandler(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const subscription = await Subscription.findOne({ owner: req.user._id });
    res.json({ mode: billing.mode, subscription: subscription ? subscription.toPublicJSON() : null });
  })
);

export default router;
