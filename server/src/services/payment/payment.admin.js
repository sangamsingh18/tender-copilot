import { Router } from 'express';
import { Payment } from '../../models/payment.model.js';
import { Subscription } from '../../models/subscription.model.js';
import { User } from '../../models/user.model.js';
import { escapeRegex, pagination } from '../../utils/validate.js';
import { httpError } from '../../utils/http-error.js';
import { logActivity } from '../../utils/log-activity.js';
import { billing, catalog } from './payment.config.js';
import { provider } from './payment.provider.js';

export const adminBilling = Router();

adminBilling.get('/', async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const subs = req.query.view === 'subscriptions';
  const model = subs ? Subscription : Payment;
  const filter = {};
  const now = new Date();
  const { status, from, to, search } = req.query;
  if (status) {
    filter.status = String(status);
    if (subs && status === 'expired') {
      delete filter.status;
      filter.$or = [{ status: 'expired' }, { status: 'active', currentPeriodEnd: { $lte: now } }];
    }
    if (subs && status === 'active') filter.currentPeriodEnd = { $gt: now };
  }
  if (from || to) {
    filter.createdAt = {};
    for (const [key, value] of [
      ['$gte', from],
      ['$lt', to],
    ]) {
      if (!value) continue;
      const date = new Date(String(value));
      if (!/^\d{4}-\d\d-\d\d$/.test(value) || !Number.isFinite(+date)) throw httpError(400, 'Invalid date.');
      filter.createdAt[key] = new Date(+date + (key === '$lt' ? 86400000 : 0));
    }
  }
  if (search) {
    const term = new RegExp(escapeRegex(String(search).slice(0, 100)), 'i');
    const owners = await User.find({ $or: [{ email: term }, { displayName: term }] }).distinct('_id');
    const fields = subs
      ? ['plan', 'razorpayPaymentId']
      : ['plan', 'razorpayPaymentId', 'razorpayOrderId', 'invoiceId', 'metadata.receipt'];
    filter.$and = [{ $or: [{ owner: { $in: owners } }, ...fields.map((key) => ({ [key]: term }))] }];
  }
  const [rows, total, summary, active] = await Promise.all([
    model
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate('owner', 'email displayName'),
    model.countDocuments(filter),
    Payment.aggregate([
      { $match: subs ? {} : filter },
      {
        $group: {
          _id: { status: '$status', currency: '$currency' },
          count: { $sum: 1 },
          net: {
            $sum: {
              $cond: [
                { $eq: ['$status', 'captured'] },
                { $subtract: ['$amount', { $ifNull: ['$refundedAmount', 0] }] },
                0,
              ],
            },
          },
        },
      },
    ]),
    Subscription.countDocuments({ status: 'active', currentPeriodEnd: { $gt: now } }),
  ]);
  res.json({
    items: rows.map((row) => ({
      ...row.toPublicJSON(),
      email: row.owner?.email,
      name: row.owner?.displayName,
    })),
    total,
    page,
    pages: Math.ceil(total / limit),
    summary,
    active,
    ...catalog(),
    refundsEnabled: catalog().configured && billing.refundsEnabled,
  });
});

adminBilling.post('/:id/refund', async (req, res) => {
  if (!catalog().configured || !billing.refundsEnabled) throw httpError(403, 'Refunds disabled.');
  if (!/^[a-f0-9]{24}$/.test(req.params.id)) throw httpError(400, 'Invalid transaction.');
  const payment = await Payment.findOneAndUpdate(
    {
      _id: req.params.id,
      status: 'captured',
      refundState: { $exists: false },
      'metadata.keyId': billing.razorpayKeyId,
      owner: { $ne: req.user._id },
    },
    { refundState: 'requested' },
    { returnDocument: 'after' }
  );
  if (!payment) throw httpError(409, 'Refund unavailable or already requested.');
  await logActivity({
    actor: req.user,
    action: 'payment.refund_requested',
    entityType: 'payment',
    entityId: payment.id,
    req,
  });
  // Keep the reservation on ambiguous provider failures. Never retry a charge reversal blindly.
  const refund = await provider((sdk) =>
    sdk.payments.refund(payment.razorpayPaymentId, { amount: payment.amount })
  );
  await Payment.updateOne({ _id: payment.id }, { refundId: refund.id });
  res.sendStatus(202);
});
