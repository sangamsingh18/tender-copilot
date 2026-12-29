import { live } from './payment.config.js';
import PDFDocument from 'pdfkit';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const logo = fileURLToPath(new URL('./bidquiver.png', import.meta.url));
const devanagari =
  require.resolve('@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-400-normal.woff');
const navy = '#10283B',
  teal = '#006D67',
  muted = '#485E70';

export function receiptPdf(payment, user) {
  const doc = new PDFDocument({
    size: 'A4',
    margin: 0,
    info: { Title: live ? 'BidQuiver payment receipt' : 'BidQuiver test payment receipt', Author: 'BidQuiver' },
  });
  const buffers = [];
  const result = new Promise((resolve, reject) => {
    doc.on('data', (chunk) => buffers.push(chunk));
    doc.on('error', reject);
    doc.on('end', () => resolve(Buffer.concat(buffers)));
  });
  doc.registerFont('Hindi', devanagari);
  const money = (value) =>
    payment.currency +
    ' ' +
    (value / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const date = (value) =>
    new Date(value).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata',
    }) + ' IST';
  const text = (value, x, y, size = 11, color = navy, bold = false, width = 510, align = 'left') => {
    const str = String(value || 'Not provided').replace(/[\r\n\t]+/g, ' ');
    const parts = str.split(/([\u0900-\u097f]+)/).filter(Boolean);
    parts.forEach((part, i) => {
      doc
        .font(/[\u0900-\u097f]/.test(part) ? 'Hindi' : bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(size)
        .fillColor(color)
        .text(part, i ? doc.x : x, i ? doc.y : y, {
          width,
          align,
          continued: i < parts.length - 1,
          lineGap: 2,
        });
    });
    return doc.y;
  };
  const rule = (y) => doc.moveTo(42, y).lineTo(553, y).strokeColor('#D5E3E7').stroke();
  doc.image(logo, 37, 28, { width: 141 });
  text(live ? 'PAYMENT RECEIPT' : 'TEST MODE', 395, 41, 11, teal, true, 158, 'right');
  rule(83);
  text('Payment receipt', 42, 107, 26, navy, true);
  text('Receipt ID  ' + payment.id, 42, 144, 10, muted);
  text(
    payment.refundedAmount === payment.amount
      ? 'REFUNDED'
      : payment.refundedAmount
        ? 'PARTIALLY REFUNDED'
        : 'CAPTURED',
    360,
    116,
    11,
    teal,
    true,
    193,
    'right'
  );
  text('ISSUED BY', 42, 187, 9, teal, true);
  text('BidQuiver', 42, 207, 14, navy, true);
  text('www.bidquiver.cv', 42, 231, 11, muted);
  text('CUSTOMER PROFILE', 253, 187, 9, teal, true);
  let y = 207;
  for (const line of [
    user.organization || 'Individual account',
    user.displayName,
    user.email,
    user.phone,
    user.location,
  ].filter(Boolean)) {
    y = text(line, 253, y, line === user.organization ? 12 : 10, navy, line === user.organization, 300) + 4;
  }
  y = Math.max(298, y + 16);
  const row = (label, value, bold = false) => {
    text(label, 42, y, 10, muted);
    y = text(value, 192, y, 11, navy, bold, 361, 'right') + 12;
  };
  rule(y - 14);
  row(
    'Subscription plan',
    payment.plan[0].toUpperCase() + payment.plan.slice(1) + ' / ' + payment.billingCycle,
    true
  );
  row('Payment date', date(payment.capturedAt || payment.createdAt));
  row('Payment method', 'Razorpay' + (payment.method ? ' / ' + payment.method.toUpperCase() : ''));
  row('Payment ID', payment.razorpayPaymentId);
  row('Order ID', payment.razorpayOrderId);
  if (payment.razorpaySubscriptionId) row('Subscription ID', payment.razorpaySubscriptionId);
  if (payment.metadata?.receipt && payment.metadata.receipt !== payment.razorpayPaymentId)
    row('Order reference', payment.metadata.receipt);
  if (payment.invoiceId) row('Invoice ID', payment.invoiceId);
  if (payment.refundId) row('Refund ID', payment.refundId);
  rule(y);
  y += 17;
  row('Payment amount', money(payment.amount));
  row('Refunded', money(payment.refundedAmount || 0));
  doc.roundedRect(42, y, 511, 49, 7).fill('#E3F6F2');
  text(live ? 'Net payment' : 'Net test payment', 56, y + 17, 13, teal, true);
  text(money(payment.amount - (payment.refundedAmount || 0)), 265, y + 15, 16, teal, true, 273, 'right');
  y = Math.max(y + 75, 738);
  rule(y);
  text(
    live ? 'Payment receipt only. This is not a tax invoice.' : 'Test receipt only. No real money was charged. This is not a tax invoice.',
    42,
    y + 15,
    10,
    navy,
    true
  );
  text('Customer details reflect the current profile. Generated ' + date(new Date()), 42, y + 34, 9, muted);
  doc.end();
  return result;
}
