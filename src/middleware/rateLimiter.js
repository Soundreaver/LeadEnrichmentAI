const rateLimit = require('express-rate-limit');
const config = require('../config');

const limiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests. Please try again later.',
      details: `Rate limit: ${config.rateLimit.maxRequests} requests per ${config.rateLimit.windowMs / 60000} minutes`,
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please try again later.',
        details: `Rate limit: ${config.rateLimit.maxRequests} requests per ${config.rateLimit.windowMs / 60000} minutes`,
      },
    });
  },
});

module.exports = limiter;
