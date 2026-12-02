// POST /api/mollie/connect-key {apiKey} — connect with a Mollie *test* API key.
const { setConn, mollie, send, fail } = require('../_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  const apiKey = String(req.body?.apiKey || '').trim();
  if (apiKey.startsWith('live_')) return send(res, 400, { error: 'This prototype only accepts test keys (test_…). Live keys are refused.' });
  if (!/^test_[A-Za-z0-9]{20,}$/.test(apiKey)) return send(res, 400, { error: 'That does not look like a Mollie test API key (test_…).' });
  const conn = { type: 'apikey', apiKey, connectedAt: new Date().toISOString() };
  try {
    await mollie(conn, res, 'GET', '/v2/methods'); // validates the key
    setConn(res, conn);
    send(res, 200, { ok: true });
  } catch (e) {
    if (e.status === 401) e.message = 'Mollie rejected this API key.';
    fail(res, e);
  }
};
