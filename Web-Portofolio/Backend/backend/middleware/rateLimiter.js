'use strict';
const rateLimit = require('express-rate-limit');

exports.contactLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 menit
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: 'Terlalu banyak permintaan. Silakan coba lagi dalam 10 menit.',
    });
  },
});

exports.statsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.session?.isAdmin,
});
