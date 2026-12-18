// An error we WANT the shopper to see (wrong input, sold out, bad coupon...).
// Anything else that goes wrong is treated as a server fault and gets a generic message.
class AppError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra; // e.g. { code: 'STOCK', items: [...] }
  }
}
module.exports = { AppError };
