const rateLimit = require('express-rate-limit');
const { sendError } = require('../utils/response');

/**
 * Rate limiter for public broadcasting API
 * Stricter limit since it's accessed by students without auth
 */
const publicApiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 60, // 60 requests per minute per IP
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    return sendError(
      res,
      'Too many requests. Please try again in a minute.',
      429
    );
  },
});

/**
 * Rate limiter for auth endpoints
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 login attempts per 15 minutes
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    return sendError(
      res,
      'Too many login attempts. Please try again after 15 minutes.',
      429
    );
  },
});

/**
 * General API rate limiter
 */
const generalLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    return sendError(res, 'Too many requests. Please slow down.', 429);
  },
});

module.exports = { publicApiLimiter, authLimiter, generalLimiter };
