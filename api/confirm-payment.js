const { handleConfirmPayment } = require('../lib/paymentHandlers');

module.exports = (req, res) => handleConfirmPayment(req, res);
