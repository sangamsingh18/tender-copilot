/**
 * Decimal-safe financial proposal arithmetic.
 *
 * Money is handled as integer minor units (2 decimals) and quantities at
 * 3 decimals with BigInt, so totals never accumulate floating-point drift.
 * Rounding is half-up and applied once per derived value.
 */

const MONEY_SCALE = 2;
const QTY_SCALE = 3;

function pow10(scale) {
  return 10n ** BigInt(scale);
}

function toMinor(value, scale) {
  if (value === null || value === undefined || value === '') return 0n;
  const raw = String(value).trim();
  if (!/^-?\d*(\.\d*)?$/.test(raw)) throw new Error(`Invalid decimal value: ${value}`);
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const [whole = '0', fraction = ''] = unsigned.split('.');
  const padded = (fraction + '0'.repeat(scale)).slice(0, scale);
  const minor = BigInt(whole || '0') * pow10(scale) + BigInt(padded || '0');
  return negative ? -minor : minor;
}

function fromMinor(minor, scale) {
  const negative = minor < 0n;
  const value = negative ? -minor : minor;
  const whole = value / pow10(scale);
  const fraction = (value % pow10(scale)).toString().padStart(scale, '0');
  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

function roundDivide(numerator, denominator) {
  if (denominator === 0n) return 0n;
  const negative = numerator < 0n;
  const value = negative ? -numerator : numerator;
  const quotient = value / denominator;
  const remainder = value % denominator;
  const rounded = remainder * 2n >= denominator ? quotient + 1n : quotient;
  return negative ? -rounded : rounded;
}

const money = (minor) => fromMinor(minor, MONEY_SCALE);
const quantity = (qtyMinor) => fromMinor(qtyMinor, QTY_SCALE);

function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Computes one fee item and the proposal totals.
 * Input values may be numbers or decimal strings; output is decimal strings.
 */
export function computeProposal(input = {}) {
  const currency = String(input.currency || 'USD').toUpperCase().slice(0, 8) || 'USD';
  const status = input.status === 'confirmed' ? 'confirmed' : 'draft';
  const items = Array.isArray(input.items) ? input.items.slice(0, 200) : [];
  const additionalCharges = toMinor(input.additionalCharges, MONEY_SCALE);
  const discount = toMinor(input.discount, MONEY_SCALE);

  let subtotal = 0n;
  let taxTotal = 0n;
  let itemAdditionalTotal = 0n;
  let itemDiscountTotal = 0n;

  const computed = items.map((item, index) => {
    const qtyMinor = toMinor(item.quantity ?? 0, QTY_SCALE);
    const priceMinor = toMinor(item.unitPrice ?? 0, MONEY_SCALE);
    const taxRateMinor = toMinor(item.taxRate ?? 0, MONEY_SCALE);
    const lineAdditional = toMinor(item.additionalCharges ?? 0, MONEY_SCALE);
    const lineDiscount = toMinor(item.discount ?? 0, MONEY_SCALE);

    // quantity (3dp) x unit price (2dp) -> 5dp; round to 2dp.
    const lineTotal = roundDivide(qtyMinor * priceMinor, pow10(QTY_SCALE));
    // line (2dp) x rate percent (2dp) / 100 -> 2dp.
    const taxAmount = roundDivide(lineTotal * taxRateMinor, 10000n);
    const total = lineTotal + taxAmount + lineAdditional - lineDiscount;

    subtotal += lineTotal;
    taxTotal += taxAmount;
    itemAdditionalTotal += lineAdditional;
    itemDiscountTotal += lineDiscount;

    return {
      index,
      description: String(item.description || '').slice(0, 300),
      unit: String(item.unit || '').slice(0, 40),
      quantity: quantity(qtyMinor),
      unitPrice: money(priceMinor),
      taxRate: fromMinor(taxRateMinor, MONEY_SCALE),
      additionalCharges: money(lineAdditional),
      discount: money(lineDiscount),
      lineTotal: money(lineTotal),
      taxAmount: money(taxAmount),
      total: money(total),
    };
  });

  const additionalTotal = itemAdditionalTotal + additionalCharges;
  const discountTotal = itemDiscountTotal + discount;
  const grandTotal = subtotal + taxTotal + additionalTotal - discountTotal;

  return {
    currency,
    status,
    items: computed,
    totals: {
      subtotal: money(subtotal),
      taxTotal: money(taxTotal),
      additionalTotal: money(additionalTotal),
      discountTotal: money(discountTotal),
      grandTotal: money(grandTotal),
      subtotalValue: toNumber(money(subtotal)),
      taxValue: toNumber(money(taxTotal)),
      grandTotalValue: toNumber(money(grandTotal)),
      itemCount: computed.length,
    },
    assumptions: String(input.assumptions || '').slice(0, 2000),
    notes: String(input.notes || '').slice(0, 2000),
    taxConfigured: computed.some((item) => toNumber(item.taxRate) > 0),
    computedAt: new Date().toISOString(),
  };
}

export function emptyProposal(currency = 'USD') {
  return computeProposal({ currency, status: 'draft', items: [] });
}

export { MONEY_SCALE };
