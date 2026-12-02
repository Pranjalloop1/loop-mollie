// GET /api/checkout/status[?id=tr_…] — first payment (from cookie) or any payment, with its mandate.
const { getConn, getLast, mollie, send, fail } = require('../_lib');

module.exports = async (req, res) => {
  const conn = getConn(req);
  const last = getLast(req);
  if (!conn) return send(res, 409, { error: 'Mollie is not connected.' });
  const id = req.query.id || last?.paymentId;
  if (!id || !/^tr_[A-Za-z0-9]+$/.test(id)) return send(res, 404, { error: 'No payment yet. Place a test order first.' });
  try {
    const p = await mollie(conn, res, 'GET', `/v2/payments/${id}`);
    let mandate = null;
    if (p.mandateId && p.customerId) {
      const m = await mollie(conn, res, 'GET', `/v2/customers/${p.customerId}/mandates/${p.mandateId}`);
      mandate = { id: m.id, method: m.method, status: m.status, details: m.details, createdAt: m.createdAt };
    }
    send(res, 200, {
      last: req.query.id ? null : last,
      payment: {
        id: p.id, status: p.status, method: p.method, sequenceType: p.sequenceType,
        amount: p.amount, customerId: p.customerId, mandateId: p.mandateId || null,
        createdAt: p.createdAt, paidAt: p.paidAt || null, details: p.details || null,
        changePaymentState: p._links?.changePaymentState?.href || null,
        checkout: p._links?.checkout?.href || null,
        dashboard: p._links?.dashboard?.href || null,
      },
      mandate,
    });
  } catch (e) {
    fail(res, e);
  }
};
