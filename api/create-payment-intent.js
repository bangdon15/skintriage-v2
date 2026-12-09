const { handleCreatePaymentIntent } = require('../lib/paymentHandlers');

module.exports = (req, res) => handleCreatePaymentIntent(req, res);
