// GET /api/mollie/oauth/start — "Connect with Mollie" button (Mollie Connect / OAuth).
const crypto = require('crypto');
const { addCookie, baseUrl, oauthConfigured } = require('../../_lib');

const SCOPES = [
  'organizations.read', 'profiles.read', 'payments.read', 'payments.write',
  'customers.read', 'customers.write', 'mandates.read', 'mandates.write', 'refunds.write',
];

module.exports = async (req, res) => {
  if (!oauthConfigured()) {
    res.statusCode = 302;
    res.setHeader('Location', '/admin?oauth=not_configured');
    return res.end();
  }
  const state = crypto.randomBytes(16).toString('hex');
  addCookie(res, 'lm_state', state, 600);
  const u = new URL('https://my.mollie.com/oauth2/authorize');
  u.searchParams.set('client_id', process.env.MOLLIE_CLIENT_ID);
  u.searchParams.set('redirect_uri', `${baseUrl(req)}/api/mollie/oauth/callback`);
  u.searchParams.set('state', state);
  u.searchParams.set('scope', SCOPES.join(' '));
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('approval_prompt', 'auto');
  res.statusCode = 302;
  res.setHeader('Location', u.toString());
  res.end();
};
