'use strict';
const express = require('express');
const path = require('path');
const auth = require('../../middleware/auth');
const db = require('../../db/database');
const contentRouter = require('../api/content');
const asyncHandler = require('../../middleware/asyncHandler');

const router = express.Router();
const viewPath = path.join(__dirname, '..', '..', 'views', 'admin', 'cms.html');

router.get('/', auth, (req, res) => res.sendFile(viewPath));

router.get('/data', auth, asyncHandler(async (req, res) => {
  const rows = await db.all('SELECT * FROM experiences ORDER BY display_order ASC, id ASC');
  res.json(rows.map(experience => ({
    ...experience,
    tags: Array.isArray(experience.tags) ? experience.tags : JSON.parse(experience.tags || '[]'),
  })));
}));

router.post('/', auth, asyncHandler(saveExperience));
router.put('/:id', auth, asyncHandler(saveExperience));

async function saveExperience(req, res) {
  const { year, title, description, tags, display_order } = req.body;
  if (!/^\d{4}$/.test(String(year)) || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'Tahun 4 digit dan judul pengalaman wajib diisi.' });
  }
  const tagsJson = JSON.stringify(parseTags(tags));
  const order = parseOrder(display_order);

  if (req.method === 'POST') {
    await db.run(
      'INSERT INTO experiences (year,title,description,tags,display_order) VALUES (?,?,?,?,?)',
      [Number(year), title.trim(), text(description), tagsJson, order]
    );
  } else {
    const result = await db.run(`
      UPDATE experiences SET year=?,title=?,description=?,tags=?,display_order=?,updated_at=CURRENT_TIMESTAMP
      WHERE id=?
    `, [Number(year), title.trim(), text(description), tagsJson, order, req.params.id]);
    if (!result.changes) return res.status(404).json({ error: 'Pengalaman tidak ditemukan.' });
  }

  contentRouter.invalidate();
  res.json({ success: true });
}

router.delete('/:id', auth, asyncHandler(async (req, res) => {
  const result = await db.run('DELETE FROM experiences WHERE id=?', [req.params.id]);
  if (!result.changes) return res.status(404).json({ error: 'Pengalaman tidak ditemukan.' });
  contentRouter.invalidate();
  res.json({ success: true });
}));

function parseTags(value) {
  return typeof value === 'string'
    ? value.split(',').map(tag => tag.trim()).filter(Boolean)
    : [];
}

function parseOrder(value) {
  const order = Number(value);
  return Number.isInteger(order) && order >= 0 ? order : 0;
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

module.exports = router;
