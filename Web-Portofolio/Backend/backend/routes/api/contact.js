'use strict';
const express = require('express');
const { body, validationResult } = require('express-validator');
const { contactLimiter } = require('../../middleware/rateLimiter');
const { sendContactEmail } = require('../../services/emailService');

const router = express.Router();

router.post('/',
  contactLimiter,
  [
    body('name').trim()
      .isLength({ min: 2, max: 100 }).withMessage('Nama harus antara 2–100 karakter.')
      .bail()
      .matches(/^[^\r\n]+$/).withMessage('Nama tidak boleh mengandung baris baru.'),
    body('email').trim()
      .isEmail().withMessage('Format email tidak valid.')
      .bail()
      .normalizeEmail(),
    body('message').trim().isLength({ min: 10, max: 2000 }).withMessage('Pesan harus antara 10–2000 karakter.'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array().map(e => ({ field: e.path, msg: e.msg })) });
    }

    const { name, email, message } = req.body;

    // Check email configured
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      console.error('[Contact] Email credentials are not configured.');
      return res.status(503).json({
        success: false,
        message: 'Layanan kontak belum dikonfigurasi. Silakan hubungi langsung via email.',
      });
    }

    try {
      await sendContactEmail({ name, email, message });
      res.json({ success: true, message: 'Pesan berhasil dikirim! Terima kasih telah menghubungi.' });
    } catch (err) {
      console.error('[Contact] Email error:', err.message);
      res.status(500).json({
        success: false,
        message: 'Gagal mengirim pesan saat ini. Silakan hubungi langsung via email.',
      });
    }
  }
);

module.exports = router;
