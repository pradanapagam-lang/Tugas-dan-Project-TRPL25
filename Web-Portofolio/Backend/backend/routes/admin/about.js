'use strict';
const express = require('express');
const path    = require('path');
const auth    = require('../../middleware/auth');
const { profileUpload } = require('../../middleware/upload');
const db      = require('../../db/database');
const contentRouter = require('../api/content');
const asyncHandler = require('../../middleware/asyncHandler');
const { deleteImage, publicImageUrl, saveImage } = require('../../services/blobStorage');

const router = express.Router();

router.get('/', auth, (req, res) => {
  res.sendFile(path.join(__dirname, '..', '..', 'views', 'admin', 'cms.html'));
});

// GET data as JSON for the page's fetch
router.get('/data', auth, asyncHandler(async (req, res) => {
  const about = await db.get('SELECT * FROM about_config WHERE id = 1');
  res.json(about || {});
}));

router.post('/save', auth, asyncHandler(async (req, res) => {
  const { full_name, tagline, bio_paragraph_1, bio_paragraph_2, domisili, availability, github_url, linkedin_url, public_email, whatsapp } = req.body;
  const requiredText = [full_name, tagline, bio_paragraph_1, domisili, availability, public_email];
  if (requiredText.some(value => typeof value !== 'string' || !value.trim())) {
    return res.status(400).json({ error: 'Nama, tagline, bio, domisili, status, dan email wajib diisi.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(public_email)) {
    return res.status(400).json({ error: 'Format email publik tidak valid.' });
  }
  for (const url of [github_url, linkedin_url]) {
    if (url && !isHttpUrl(url)) return res.status(400).json({ error: 'Link sosial harus menggunakan URL HTTP/HTTPS yang valid.' });
  }
  await db.run(`
    UPDATE about_config SET
      full_name=?, tagline=?, bio_paragraph_1=?, bio_paragraph_2=?,
      domisili=?, availability=?, github_url=?, linkedin_url=?,
      public_email=?, whatsapp=?, updated_at=CURRENT_TIMESTAMP
    WHERE id=1
  `, [full_name, tagline, bio_paragraph_1, bio_paragraph_2, domisili, availability, github_url, linkedin_url, public_email, whatsapp]);
  contentRouter.invalidate();
  res.json({ success: true });
}));

router.post('/photo', auth, profileUpload.single('photo'), asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'File tidak valid.' });

  const old = await db.get('SELECT photo_path FROM about_config WHERE id=1');
  const photoPath = await saveImage(req.file, 'profile');
  try {
    await db.run('UPDATE about_config SET photo_path=?, updated_at=CURRENT_TIMESTAMP WHERE id=1', [photoPath]);
  } catch (error) {
    await deleteImage(photoPath, 'profile');
    throw error;
  }
  if (old?.photo_path) await deleteImage(old.photo_path, 'profile');
  contentRouter.invalidate();
  res.json({ success: true, photo_url: publicImageUrl(photoPath) });
}));

function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

module.exports = router;
