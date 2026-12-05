'use strict';
module.exports = function requireAdmin(req, res, next) {
  if (req.session && req.session.isAdmin) return next();
  const acceptsJson = (req.get('accept') || '').includes('application/json');
  if (req.xhr || req.path.startsWith('/api/admin') || acceptsJson) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  res.redirect('/admin/login');
};
