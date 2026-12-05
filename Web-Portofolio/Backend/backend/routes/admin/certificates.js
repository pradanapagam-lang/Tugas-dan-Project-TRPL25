'use strict';
const express = require('express');
const path = require('path');
const auth = require('../../middleware/auth');
const { certUpload } = require('../../middleware/upload');
const db = require('../../db/database');
const contentRouter = require('../api/content');
const asyncHandler = require('../../middleware/asyncHandler');
const { deleteImage, saveImage } = require('../../services/blobStorage');

const router = express.Router();
const viewPath = path.join(__dirname, '..', '..', 'views', 'admin', 'cms.html');

router.get('/', auth, (req, res) => res.sendFile(viewPath));

router.get('/data', auth, asyncHandler(async (req, res) => {
  res.json(await db.all('SELECT * FROM certificates ORDER BY display_order ASC, id ASC'));
}));

router.post('/', auth, certUpload.single('image'), asyncHandler(async (req, res) => {
  const validationError = validateCertificate(req.body);
  if (validationError) return res.status(400).json({ error: validationError });
  const { title, issuer, year, description, display_order, is_visible } = req.body;
  const imagePath = req.file ? await saveImage(req.file, 'certificates') : null;
  try {
    await db.run(`
      INSERT INTO certificates (title,issuer,year,image_path,description,display_order,is_visible)
      VALUES (?,?,?,?,?,?,?)
    `, [
      title.trim(), text(issuer), year ? Number(year) : null,
      imagePath,
      text(description), parseOrder(display_order), is_visible === '0' ? 0 : 1
    ]);
  } catch (error) {
    if (imagePath) {
      try {
        await deleteImage(imagePath, 'certificates');
      } catch (cleanupError) {
        console.error('[Upload] Gagal membersihkan gambar sertifikat setelah penyimpanan gagal:', cleanupError.message);
      }
    }
    throw error;
  }
  contentRouter.invalidate();
  res.json({ success: true });
}));

router.put('/:id', auth, certUpload.single('image'), asyncHandler(async (req, res) => {
  const validationError = validateCertificate(req.body);
  if (validationError) return res.status(400).json({ error: validationError });
  const current = await db.get('SELECT image_path FROM certificates WHERE id=?', [req.params.id]);
  if (!current) return res.status(404).json({ error: 'Sertifikat tidak ditemukan.' });
  const { title, issuer, year, description, display_order, is_visible } = req.body;
  const imagePath = req.file ? await saveImage(req.file, 'certificates') : current.image_path;
  try {
    await db.run(`
      UPDATE certificates SET title=?,issuer=?,year=?,image_path=?,description=?,display_order=?,
        is_visible=?,updated_at=CURRENT_TIMESTAMP WHERE id=?
    `, [
      title.trim(), text(issuer), year ? Number(year) : null,
      imagePath,
      text(description), parseOrder(display_order), is_visible === '0' ? 0 : 1, req.params.id
    ]);
  } catch (error) {
    if (req.file && imagePath) {
      try {
        await deleteImage(imagePath, 'certificates');
      } catch (cleanupError) {
        console.error('[Upload] Gagal membersihkan gambar sertifikat setelah penyimpanan gagal:', cleanupError.message);
      }
    }
    throw error;
  }
  if (req.file && current.image_path) await deleteImage(current.image_path, 'certificates');
  contentRouter.invalidate();
  res.json({ success: true });
}));

router.delete('/:id', auth, asyncHandler(async (req, res) => {
  const current = await db.get('SELECT image_path FROM certificates WHERE id=?', [req.params.id]);
  if (!current) return res.status(404).json({ error: 'Sertifikat tidak ditemukan.' });
  await db.run('DELETE FROM certificates WHERE id=?', [req.params.id]);
  if (current.image_path) await deleteImage(current.image_path, 'certificates');
  contentRouter.invalidate();
  res.json({ success: true });
}));

function validateCertificate(data) {
  if (typeof data.title !== 'string' || !data.title.trim()) return 'Judul sertifikat wajib diisi.';
  if (data.year && !/^\d{4}$/.test(data.year)) return 'Tahun harus terdiri dari 4 digit.';
  return null;
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function parseOrder(value) {
  const order = Number(value);
  return Number.isInteger(order) && order >= 0 ? order : 0;
}

module.exports = router;
