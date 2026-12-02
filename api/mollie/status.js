// GET /api/mollie/status — what Loop admin shows on the Mollie settings card.
const { getConn, mollie, send, fail, oauthConfigured } = require('../_lib');

const WANTED = ['ideal', 'bancontact', 'paybybank', 'directdebit', 'creditcard'];

module.exports = async (req, res) => {
  const conn = getConn(req);
  if (!conn) return send(res, 200, { connected: false, oauthAvailable: oauthConfigured() });
  try {
    let profile = null, profiles = [], organization = null;
    if (conn.type === 'apikey') {
      try { profile = await mollie(conn, res, 'GET', '/v2/profiles/me'); } catch (_) {}
    } else {
      organization = await mollie(conn, res, 'GET', '/v2/organizations/me').catch(() => null);
      const list = await mollie(conn, res, 'GET', '/v2/profiles?limit=50');
      profiles = (list._embedded?.profiles || []).map((p) => ({ id: p.id, name: p.name, website: p.website, status: p.status }));
      profile = profiles.find((p) => p.id === conn.profileId) || null;
    }
    // Methods available for a *first* (mandate-creating) payment, plus recurring (SEPA DD) check.
    const first = await mollie(conn, res, 'GET', '/v2/methods?sequenceType=first&locale=en_US', null, { needsProfile: true });
    const recurring = await mollie(conn, res, 'GET', '/v2/methods?sequenceType=recurring&locale=en_US', null, { needsProfile: true });
    const firstIds = new Set((first._embedded?.methods || []).map((m) => m.id));
    const recurIds = new Set((recurring._embedded?.methods || []).map((m) => m.id));
    const methods = WANTED.map((id) => {
      const m = [...(first._embedded?.methods || []), ...(recurring._embedded?.methods || [])].find((x) => x.id === id);
      return {
        id,
        description: m?.description || id,
        image: m?.image?.svg || null,
        firstPayment: firstIds.has(id),
        recurring: recurIds.has(id),
      };
    });
    send(res, 200, {
      connected: true,
      type: conn.type,
      mode: 'test',
      connectedAt: conn.connectedAt,
      keyHint: conn.type === 'apikey' ? conn.apiKey.slice(0, 9) + '…' + conn.apiKey.slice(-4) : null,
      organization: organization ? { id: organization.id, name: organization.name } : null,
      profile: profile ? { id: profile.id, name: profile.name, website: profile.website } : null,
      profiles,
      methods,
      sepaReady: recurIds.has('directdebit'),
      oauthAvailable: oauthConfigured(),
    });
  } catch (e) {
    fail(res, e);
  }
};
