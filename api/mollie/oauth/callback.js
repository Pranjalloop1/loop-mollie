// GET /api/mollie/oauth/callback?code&state — exchange code, store tokens, pick first profile.
const { readCookie, addCookie, setConn, baseUrl, MOLLIE_API, mollie } = require('../../_lib');

module.exports = async (req, res) => {
  const go = (q) => { res.statusCode = 302; res.setHeader('Location', `/admin?${q}`); res.end(); };
  const { code, state, error } = req.query;
  if (error) return go(`oauth=denied`);
  if (!state || state !== readCookie(req, 'lm_state')) return go('oauth=bad_state');
  addCookie(res, 'lm_state', '', 0);
  try {
    const r = await fetch(`${MOLLIE_API}/oauth2/tokens`, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${process.env.MOLLIE_CLIENT_ID}:${process.env.MOLLIE_CLIENT_SECRET}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: `${baseUrl(req)}/api/mollie/oauth/callback`,
      }),
    });
    const j = await r.json();
    if (!r.ok) return go('oauth=token_error');
    const conn = {
      type: 'oauth',
      accessToken: j.access_token,
      refreshToken: j.refresh_token,
      expiresAt: Date.now() + j.expires_in * 1000,
      connectedAt: new Date().toISOString(),
    };
    const profiles = await mollie(conn, res, 'GET', '/v2/profiles?limit=50');
    conn.profileId = profiles._embedded?.profiles?.[0]?.id || null;
    setConn(res, conn);
    go('oauth=connected');
  } catch (_) {
    go('oauth=error');
  }
};
