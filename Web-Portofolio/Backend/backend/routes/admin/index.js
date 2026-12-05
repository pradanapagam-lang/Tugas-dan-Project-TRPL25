'use strict';
const express = require('express');
const bcrypt  = require('bcryptjs');
const crypto  = require('crypto');
const db      = require('../../db/database');
const path    = require('path');
const rateLimit = require('express-rate-limit');
const asyncHandler = require('../../middleware/asyncHandler');

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak percobaan masuk. Coba lagi nanti.' },
});

router.get('/csrf', (req, res) => {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  res.set('Cache-Control', 'no-store');
  res.json({ token: req.session.csrfToken });
});

// GET /admin → redirect dashboard atau login
router.get('/', (req, res) => {
  if (req.session?.isAdmin) return res.redirect('/admin/dashboard');
  res.redirect('/admin/login');
});

// GET /admin/login
router.get('/login', (req, res) => {
  if (req.session?.isAdmin) return res.redirect('/admin/dashboard');
  res.sendFile(path.join(__dirname, '..', '..', 'views', 'admin', 'login.html'));
});

// POST /admin/login
router.post('/login', loginLimiter, asyncHandler(async (req, res) => {
  const username = typeof req.body.username === 'string' ? req.body.username.trim().toLowerCase() : '';
  const password = req.body.password;
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    return res.status(400).json({ error: 'Username wajib diisi (3–32 karakter: huruf, angka, titik, garis bawah, atau tanda hubung).' });
  }
  if (typeof password !== 'string' || password.length < 10) {
    return res.status(400).json({ error: 'Password wajib memiliki minimal 10 karakter.' });
  }

  const admin = await db.get('SELECT username, password_hash FROM admin_credentials WHERE id = 1');
  const passwordMatches = admin && bcrypt.compareSync(password, admin.password_hash);
  if (!admin || admin.username !== username || !passwordMatches) {
    return res.status(401).json({ error: 'Username atau password salah.' });
  }

  req.session = {
    isAdmin: true,
    csrfToken: crypto.randomBytes(32).toString('hex'),
  };
  res.json({ success: true, redirect: '/admin/dashboard' });
}));

// POST /admin/logout
router.post('/logout', (req, res) => {
  req.session = null;
  res.json({ success: true, redirect: '/admin/login' });
});

// GET /admin/dashboard
router.get('/dashboard', require('../../middleware/auth'), (req, res) => {
  res.sendFile(path.join(__dirname, '..', '..', 'views', 'admin', 'dashboard.html'));
});

module.exports = router;
