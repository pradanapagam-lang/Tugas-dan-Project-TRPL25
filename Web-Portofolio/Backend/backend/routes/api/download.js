'use strict';
const express = require('express');
const path    = require('path');
const fs      = require('fs');
const crypto  = require('crypto');
const db      = require('../../db/database');
const asyncHandler = require('../../middleware/asyncHandler');

const router  = express.Router();
const CV_PATH = process.env.CV_PATH
  ? path.resolve(process.env.CV_PATH)
  : [
    path.resolve(__dirname, '..', '..', '..', 'Asset', 'CV.pdf'),
    path.resolve(__dirname, '..', '..', 'Asset', 'CV.pdf'),
  ].find(candidate => fs.existsSync(candidate));

router.get('/cv', asyncHandler(async (req, res) => {
  if (process.env.NODE_ENV !== 'production' && (!CV_PATH || !fs.existsSync(CV_PATH))) {
    return res.status(404).json({ error: 'File CV tidak tersedia saat ini.' });
  }

  // Log unduhan (hash IP, bukan IP mentah)
  const rawIp  = req.ip || req.socket?.remoteAddress || '';
  const ipHash = crypto.createHash('sha256').update(rawIp).digest('hex');
  await db.run(
    'INSERT INTO download_logs (file_name, ip_hash, user_agent) VALUES (?, ?, ?)',
    ['CV_Rifki_Hakim_Pradana.pdf', ipHash, req.get('user-agent') || '']
  );

  if (process.env.NODE_ENV === 'production') {
    return res.redirect(302, '/Asset/CV.pdf');
  }

  if (req.query.inline === '1') {
    res.type('application/pdf');
    res.set('Content-Disposition', 'inline; filename="CV_Rifki_Hakim_Pradana.pdf"');
    return res.sendFile(CV_PATH);
  }
  res.download(CV_PATH, 'CV_Rifki_Hakim_Pradana.pdf');
}));

module.exports = router;
