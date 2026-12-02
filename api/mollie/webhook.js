// POST /api/mollie/webhook — Mollie posts id=tr_… on every status change.
// Real Loop: fetch the payment, then (first payment) create the subscription +
// store the mandate, or (renewal) complete the Shopify draft order on `paid`
// and hand failures to Payment Recovery. The prototype is stateless, so it acks.
module.exports = async (req, res) => {
  console.log('mollie webhook', req.body?.id || null);
  res.status(200).end('ok');
};
