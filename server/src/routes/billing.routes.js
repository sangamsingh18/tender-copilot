import crypto from 'node:crypto';
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { Payment } from '../models/payment.model.js';
import { Subscription } from '../models/subscription.model.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../utils/async-handler.js';
import { httpError } from '../utils/http-error.js';

const router = Router();

const ALLOWED_PLANS = new Set(['starter', 'professional', 'enterprise']);
const ALLOWED_CYCLES = new Set(['monthly', 'yearly']);

function parsePlanPrices() {
  const raw = String(env.billing.planPrices || '').trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function planAmount(plan, billingCycle) {
  const prices = parsePlanPrices();
  if (!prices) return null;
  const entry = prices[plan];
  if (!entry || typeof entry !== 'object') return null;
  const amount = Number(entry[billingCycle]);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return Math.round(amount);
}

function isConfigured() {
  return Boolean(env.billing.razorpayKeyId && env.billing.razorpayKeySecret);
}

function configuredOrThrow() {
  if (!isConfigured()) {
    throw httpError(503, 'Payments are not configured in this deployment. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.');
  }
}

router.use(requireAuth);

router.get(
  '/config',
  asyncHandler(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      configured: isConfigured(),
      keyId: isConfigured() ? env.billing.razorpayKeyId : '',
      currency: env.billing.currency,
      prices: parsePlanPrices() || {},
    });
  })
);

router.post(
  '/create-order',
  asyncHandler(async (req, res) => {
    configuredOrThrow();
    const body = req.body || {};
    const plan = String(body.plan || '').trim().toLowerCase();
    const billingCycle = String(body.billingCycle || '').trim().toLowerCase();
    if (!ALLOWED_PLANS.has(plan)) throw httpError(400, 'Select a valid plan.');
    if (!ALLOWED_CYCLES.has(billingCycle)) throw httpError(400, 'Select a valid billing cycle.');

    const amount = planAmount(plan, billingCycle);
    if (amount === null) {
      throw httpError(503, 'Pricing is not configured for this plan. Set BILLING_PLAN_PRICES.');
    }

    const receipt = `bq_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const auth = Buffer.from(`${env.billing.razorpayKeyId}:${env.billing.razorpayKeySecret}`).toString('base64');
    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount,
        currency: env.billing.currency,
        receipt,
        notes: { plan, billingCycle, userId: String(req.user._id) },
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw httpError(502, data?.error?.description || 'Could not create the payment order.');
    }

    const payment = await Payment.create({
      owner: req.user._id,
      plan,
      billingCycle,
      amount,
      currency: env.billing.currency,
      razorpayOrderId: data.id,
      status: 'created',
      metadata: { receipt },
    });

    res.status(201).json({
      keyId: env.billing.razorpayKeyId,
      orderId: data.id,
      amount,
      currency: env.billing.currency,
      plan,
      billingCycle,
      paymentId: payment._id.toString(),
    });
  })
);

router.post(
  '/verify',
  asyncHandler(async (req, res) => {
    configuredOrThrow();
    const body = req.body || {};
    const orderId = String(body.razorpay_order_id || '').trim();
    const paymentId = String(body.razorpay_payment_id || '').trim();
    const signature = String(body.razorpay_signature || '').trim();
    if (!orderId || !paymentId || !signature) {
      throw httpError(400, 'Missing payment verification fields.');
    }

    const payment = await Payment.findOne({ razorpayOrderId: orderId, owner: req.user._id });
    if (!payment) throw httpError(404, 'Payment order not found.');

    const expected = crypto
      .createHmac('sha256', env.billing.razorpayKeySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (expected !== signature) {
      payment.status = 'failed';
      payment.failureReason = 'Signature verification failed';
      await payment.save();
      throw httpError(400, 'Payment verification failed.');
    }

    // Confirm with Razorpay to avoid trusting client-only data.
    const auth = Buffer.from(`${env.billing.razorpayKeyId}:${env.billing.razorpayKeySecret}`).toString('base64');
    const verifyResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Basic ${auth}` },
    });
    const paymentData = await verifyResponse.json().catch(() => ({}));
    if (!verifyResponse.ok || paymentData?.status !== 'captured') {
      payment.status = 'failed';
      payment.failureReason = paymentData?.error?.description || 'Payment not captured';
      await payment.save();
      throw httpError(400, 'Payment was not captured.');
    }

    payment.razorpayPaymentId = paymentId;
    payment.razorpaySignature = signature;
    payment.status = 'captured';
    payment.capturedAt = new Date();
    await payment.save();

    const now = new Date();
    const end = new Date(now);
    if (payment.billingCycle === 'yearly') end.setFullYear(end.getFullYear() + 1);
    else end.setMonth(end.getMonth() + 1);

    const subscription = await Subscription.findOneAndUpdate(
      { owner: req.user._id },
      {
        owner: req.user._id,
        plan: payment.plan,
        billingCycle: payment.billingCycle,
        status: 'active',
        currentPeriodStart: now,
        currentPeriodEnd: end,
        lastPaymentId: payment._id,
        razorpayPaymentId: paymentId,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.json({ payment: payment.toPublicJSON(), subscription: subscription.toPublicJSON() });
  })
);

router.get(
  '/payments',
  asyncHandler(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const payments = await Payment.find({ owner: req.user._id }).sort({ createdAt: -1 }).limit(50);
    res.json({ payments: payments.map((p) => p.toPublicJSON()) });
  })
);

router.get(
  '/subscription',
  asyncHandler(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const subscription = await Subscription.findOne({ owner: req.user._id });
    res.json({ subscription: subscription ? subscription.toPublicJSON() : null });
  })
);

export default router;
