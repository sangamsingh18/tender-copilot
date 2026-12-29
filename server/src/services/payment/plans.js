import { billingCollection } from './payment.config.js';
import mongoose from 'mongoose';
import { catalog, plans, billing } from './payment.config.js';
import { provider } from './payment.provider.js';
import { httpError } from '../../utils/http-error.js';

export const BillingPlan = mongoose.model(
  'BillingPlan',
  new mongoose.Schema({
    _id: String,
    plan: String,
    amount: Number,
    providerId: String,
    reservedAt: Date,
  }),
  billingCollection('billingplans')
);

export async function resolvePlan(plan) {
  const { configured, prices } = catalog();
  if (!configured || !plans.includes(plan) || !prices[plan]?.monthly)
    throw httpError(409, 'Monthly checkout unavailable.');
  const amount = prices[plan].monthly;
  const key = [billing.razorpayKeyId, plan, amount].join(':');
  const existing = await BillingPlan.findById(key);
  if (existing?.providerId) return existing;
  const reservedAt = new Date();
  try {
    await BillingPlan.updateOne(
      {
        _id: key,
        providerId: null,
        $or: [{ reservedAt: null }, { reservedAt: { $lt: new Date(Date.now() - 120000) } }],
      },
      { $set: { reservedAt, plan, amount } },
      { upsert: true }
    );
  } catch (e) {
    if (e.code === 11000) throw httpError(409, 'Plan setup in progress. Retry shortly.');
    throw e;
  }
  const remote = await provider(async (sdk) => {
    const item = { name: 'BidQuiver ' + plan[0].toUpperCase() + plan.slice(1), currency: 'INR', amount };
    for (let skip = 0; ; skip += 100) {
      const { items } = await sdk.plans.all({ count: 100, skip });
      const found = items.find(
        (p) =>
          p.period === 'monthly' &&
          p.interval === 1 &&
          p.item?.name === item.name &&
          p.item.amount === amount &&
          p.item.currency === 'INR'
      );
      if (found) return found;
      if (items.length < 100) break;
    }
    return sdk.plans.create({ period: 'monthly', interval: 1, item });
  });
  if (
    !/^plan_[a-zA-Z0-9]+$/.test(remote.id) ||
    remote.item.amount !== amount ||
    remote.item.currency !== 'INR'
  )
    throw httpError(502, 'Invalid plan response.');
  return BillingPlan.findOneAndUpdate(
    { _id: key, reservedAt },
    { $set: { providerId: remote.id } },
    { returnDocument: 'after' }
  );
}
