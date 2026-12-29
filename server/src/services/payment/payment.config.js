import { env } from '../../config/env.js';

export const billing = env.billing;
export const live = billing.mode === 'live';
export function billingCollection(name) {
  return live ? 'live_' + name : name;
}
const approved = { starter: 49900, professional: 99900, enterprise: 199900 };
export const plans = ['starter', 'professional', 'enterprise'];
export const cycles = ['monthly', 'yearly'];

export function catalog(config = billing) {
  let input;
  try {
    input = config.planPrices ? JSON.parse(config.planPrices) : {
      starter: { monthly: 49900 }, professional: { monthly: 99900 }, enterprise: { monthly: 199900 },
    };
  } catch {
    input = {};
  }
  const prices = {};
  for (const plan of plans) {
    for (const cycle of cycles) {
      const amount = input?.[plan]?.[cycle];
      if (Number.isSafeInteger(amount) && amount > 0) (prices[plan] ??= {})[cycle] = amount;
    }
  }
  const mode = config.mode ?? 'test';
  const eligible = mode === 'live'
    ? env.isProduction && config.liveEnabled === true &&
      process.env.BILLING_ALLOW_TEST_CHECKOUT !== 'true' &&
      /^rzp_live_[a-zA-Z0-9]+$/.test(config.razorpayKeyId) &&
      config.webhookSecret !== config.razorpayKeySecret &&
      plans.every(plan => prices[plan]?.monthly === approved[plan] && !prices[plan].yearly)
    : mode === 'test' && !config.liveEnabled &&
      (!env.isProduction || process.env.BILLING_ALLOW_TEST_CHECKOUT === 'true') &&
      /^rzp_test_[a-zA-Z0-9]+$/.test(config.razorpayKeyId);
  const configured = Boolean(
    eligible && config.currency === 'INR' &&
    config.razorpayKeySecret &&
    config.webhookSecret &&
    !env.authDevMode &&
    Object.keys(prices).length
  );
  return { mode, prices, currency: config.currency, configured, keyId: configured ? config.razorpayKeyId : '' };
}
