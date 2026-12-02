const { clearConn, send } = require('../_lib');
module.exports = async (req, res) => {
  clearConn(res);
  send(res, 200, { ok: true });
};
