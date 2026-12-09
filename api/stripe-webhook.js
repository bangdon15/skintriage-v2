const { handleStripeWebhook } = require('../lib/paymentHandlers');

module.exports = (req, res) => handleStripeWebhook(req, res);
module.exports.config = {
  api: {
    bodyParser: false
  }
};
