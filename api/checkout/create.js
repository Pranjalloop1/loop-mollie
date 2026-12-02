// POST /api/checkout/create — the iDEAL/Bancontact side of the checkout switcher.
// Mirrors what happens on the Mollie rail: customer + `sequenceType=first` payment,
// which yields a SEPA Direct Debit mandate once paid (proven in Run 1, 2026-12-01).
// In production this payment is taken inside Shopify checkout by the Mollie
// Shopify payment app; Loop then reads it from the order. Here the replica
// checkout calls Mollie directly so the whole loop can be tested end to end.
const crypto = require('crypto');
const { getConn, mollie, send, fail, baseUrl, setLast } = require('../_lib');

const METHODS = new Set(['ideal', 'bancontact', 'paybybank']);

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  const conn = getConn(req);
  if (!conn) return send(res, 409, { error: 'Mollie is not connected. Open Loop admin → Settings → Payments → Connect Mollie.' });
  const b = req.body || {};
  const method = String(b.method || 'ideal');
  if (!METHODS.has(method)) return send(res, 400, { error: 'Unsupported method' });
  const amount = Number(b.amount);
  if (!(amount > 0 && amount < 1000)) return send(res, 400, { error: 'Bad amount' });
  const email = String(b.email || '').slice(0, 120);
  const name = String(b.name || 'Test Customer').slice(0, 120);
  const orderRef = '#LP' + crypto.randomInt(1000, 9999);
  try {
    const customer = await mollie(conn, res, 'POST', '/v2/customers', {
      name, email,
      metadata: { source: 'loop-mollie-prototype', shop: 'trylumin.co' },
    });
    const base = baseUrl(req);
    const payment = await mollie(conn, res, 'POST', '/v2/payments', {
      amount: { currency: 'EUR', value: amount.toFixed(2) },
      description: `Lumin ${orderRef} – first subscription order`,
      redirectUrl: `${base}/thanks`,
      cancelUrl: `${base}/checkout?cancelled=1`,
      webhookUrl: `${base}/api/mollie/webhook`,
      method,
      sequenceType: 'first',
      customerId: customer.id,
      locale: 'en_US',
      metadata: {
        loop_flow: 'mollie_first_order',
        order_ref: orderRef,
        shopify_variant_id: b.variantId,
        native_selling_plan_id: b.nativePlanId,
        twin_selling_plan_id: b.twinPlanId,
        quantity: b.quantity,
      },
    }, { needsProfile: true });
    setLast(res, {
      orderRef,
      customerId: customer.id,
      paymentId: payment.id,
      method,
      amount: amount.toFixed(2),
      cart: {
        variantTitle: b.variantTitle, planName: b.planName, quantity: b.quantity,
        nativePlanId: b.nativePlanId, twinPlanId: b.twinPlanId, variantId: b.variantId,
        lineAmount: b.lineAmount, shipping: b.shipping,
      },
      email, name,
      createdAt: new Date().toISOString(),
    });
    send(res, 200, {
      checkoutUrl: payment._links?.checkout?.href,
      paymentId: payment.id,
      customerId: customer.id,
      request: { sequenceType: 'first', method, amount: amount.toFixed(2), currency: 'EUR' },
    });
  } catch (e) {
    fail(res, e);
  }
};
