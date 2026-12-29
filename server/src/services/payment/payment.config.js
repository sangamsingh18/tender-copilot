import { env } from '../../config/env.js';

export const billing = env.billing;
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
  const configured = Boolean(
    (!env.isProduction || process.env.BILLING_ALLOW_TEST_CHECKOUT === 'true') &&
    config.currency === 'INR' &&
    /^rzp_test_[a-zA-Z0-9]+$/.test(config.razorpayKeyId) &&
    config.razorpayKeySecret &&
    config.webhookSecret &&
    !env.authDevMode &&
    Object.keys(prices).length
  );
  return { prices, currency: config.currency, configured, keyId: configured ? config.razorpayKeyId : '' };
}
