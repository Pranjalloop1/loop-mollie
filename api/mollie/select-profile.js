// POST /api/mollie/select-profile {profileId} — OAuth only: pick which Mollie profile Loop charges on.
const { getConn, setConn, send } = require('../_lib');
module.exports = async (req, res) => {
  const conn = getConn(req);
  if (!conn || conn.type !== 'oauth') return send(res, 400, { error: 'Not connected via Mollie Connect' });
  const profileId = String(req.body?.profileId || '');
  if (!/^pfl_[A-Za-z0-9]+$/.test(profileId)) return send(res, 400, { error: 'Bad profile id' });
  setConn(res, { ...conn, profileId });
  send(res, 200, { ok: true });
};
