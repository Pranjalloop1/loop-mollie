// POST /api/checkout/renew — what Loop's Mollie billing worker does on the billing date:
// a `recurring` payment on the stored SEPA DD mandate. It starts `pending`; Loop creates
// a priced Shopify draft order now and completes it only when Mollie reports `paid`.
const crypto = require('crypto');
const { getConn, getLast, mollie, send, fail, baseUrl } = require('../_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  const conn = getConn(req);
  const last = getLast(req);
  if (!conn || !last) return send(res, 409, { error: 'No connected Mollie account or no first order.' });
  try {
    const first = await mollie(conn, res, 'GET', `/v2/payments/${last.paymentId}`);
    if (!first.mandateId) return send(res, 409, { error: `No mandate yet (first payment is "${first.status}"). Pay the first order first.` });
    const attemptId = 'ba_' + crypto.randomBytes(5).toString('hex');
    const value = Number(last.cart.lineAmount || last.amount).toFixed(2);
    const p = await mollie(conn, res, 'POST', '/v2/payments', {
      amount: { currency: 'EUR', value },
      description: `Lumin subscription renewal ${last.orderRef}`,
      sequenceType: 'recurring',
      customerId: first.customerId,
      mandateId: first.mandateId,
      webhookUrl: `${baseUrl(req)}/api/mollie/webhook`,
      metadata: { loop_flow: 'mollie_renewal', loop_billing_attempt_id: attemptId, order_ref: last.orderRef },
    }, { needsProfile: true });
    send(res, 200, {
      attemptId,
      payment: {
        id: p.id, status: p.status, method: p.method, sequenceType: p.sequenceType, amount: p.amount,
        mandateId: p.mandateId, changePaymentState: p._links?.changePaymentState?.href || null,
      },
    });
  } catch (e) {
    fail(res, e);
  }
};
