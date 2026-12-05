'use strict';
const crypto = require('crypto');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

module.exports = function csrfProtection(req, res, next) {
  if (!req.path.startsWith('/admin') || SAFE_METHODS.has(req.method)) {
    return next();
  }

  const supplied = req.get('x-csrf-token') || req.body?._csrf;
  const expected = req.session?.csrfToken;
  if (!supplied || !expected) {
    return res.status(403).json({ error: 'Token keamanan tidak valid. Muat ulang halaman.' });
  }

  const suppliedBuffer = Buffer.from(String(supplied));
  const expectedBuffer = Buffer.from(expected);
  if (suppliedBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(suppliedBuffer, expectedBuffer)) {
    return res.status(403).json({ error: 'Token keamanan tidak valid. Muat ulang halaman.' });
  }

  next();
};
