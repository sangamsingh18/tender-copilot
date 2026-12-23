import Razorpay from 'razorpay';
import { billing, catalog } from './payment.config.js';
import { httpError } from '../../utils/http-error.js';

let client;
export async function provider(operation) {
  if (!catalog().configured) throw httpError(409, 'Checkout is unavailable.');
  if (!client) {
    client = new Razorpay({ key_id: billing.razorpayKeyId, key_secret: billing.razorpayKeySecret });
    client.api.rq.defaults.timeout = 12000;
  }
  try {
    return await operation(client);
  } catch {
    throw httpError(502, 'Payment service unavailable');
  }
}
