'use strict';
const express = require('express');
const auth    = require('../../middleware/auth');
const db      = require('../../db/database');
const contentRouter = require('../api/content');
const asyncHandler = require('../../middleware/asyncHandler');

const router = express.Router();

router.get('/', auth, (req, res) => {
  res.sendFile(require('path').join(__dirname, '..', '..', 'views', 'admin', 'cms.html'));
});

router.get('/data', auth, asyncHandler(async (req, res) => {
  const cats   = await db.all('SELECT * FROM skill_categories ORDER BY display_order ASC');
  const items  = await db.all('SELECT * FROM skill_items ORDER BY display_order ASC');
  res.json(cats.map(c => ({ ...c, items: items.filter(i => i.category_id === c.id) })));
}));

// Tambah kategori
router.post('/category', auth, asyncHandler(async (req, res) => {
  const { label, display_order } = req.body;
  if (!label?.trim()) return res.status(400).json({ error: 'Label wajib diisi.' });
  const { lastInsertRowid } = await db.run(
    'INSERT INTO skill_categories (label, display_order) VALUES (?,?) RETURNING id',
    [label.trim(), parseOrder(display_order)]
  );
  contentRouter.invalidate();
  res.json({ success: true, id: lastInsertRowid });
}));

// Edit kategori
router.put('/category/:id', auth, asyncHandler(async (req, res) => {
  const { label, display_order } = req.body;
  if (typeof label !== 'string' || !label.trim()) return res.status(400).json({ error: 'Label wajib diisi.' });
  const result = await db.run(
    'UPDATE skill_categories SET label=?, display_order=? WHERE id=?',
    [label.trim(), parseOrder(display_order), req.params.id]
  );
  if (!result.changes) return res.status(404).json({ error: 'Kategori tidak ditemukan.' });
  contentRouter.invalidate();
  res.json({ success: true });
}));

// Hapus kategori (cascade hapus items)
router.delete('/category/:id', auth, asyncHandler(async (req, res) => {
  const result = await db.run('DELETE FROM skill_categories WHERE id=?', [req.params.id]);
  if (!result.changes) return res.status(404).json({ error: 'Kategori tidak ditemukan.' });
  contentRouter.invalidate();
  res.json({ success: true });
}));

// Tambah item
router.post('/item', auth, asyncHandler(async (req, res) => {
  const { category_id, name, display_order } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Nama item wajib diisi.' });
  if (!Number.isInteger(Number(category_id)) || !await db.get('SELECT id FROM skill_categories WHERE id=?', [Number(category_id)])) {
    return res.status(400).json({ error: 'Kategori tidak valid.' });
  }
  const { lastInsertRowid } = await db.run(
    'INSERT INTO skill_items (category_id, name, display_order) VALUES (?,?,?) RETURNING id',
    [Number(category_id), name.trim(), parseOrder(display_order)]
  );
  contentRouter.invalidate();
  res.json({ success: true, id: lastInsertRowid });
}));

// Edit item
router.put('/item/:id', auth, asyncHandler(async (req, res) => {
  const { name, display_order } = req.body;
  if (typeof name !== 'string' || !name.trim()) return res.status(400).json({ error: 'Nama item wajib diisi.' });
  const result = await db.run(
    'UPDATE skill_items SET name=?, display_order=? WHERE id=?',
    [name.trim(), parseOrder(display_order), req.params.id]
  );
  if (!result.changes) return res.status(404).json({ error: 'Item tidak ditemukan.' });
  contentRouter.invalidate();
  res.json({ success: true });
}));

// Hapus item
router.delete('/item/:id', auth, asyncHandler(async (req, res) => {
  const result = await db.run('DELETE FROM skill_items WHERE id=?', [req.params.id]);
  if (!result.changes) return res.status(404).json({ error: 'Item tidak ditemukan.' });
  contentRouter.invalidate();
  res.json({ success: true });
}));

function parseOrder(value) {
  const order = Number(value);
  return Number.isInteger(order) && order >= 0 ? order : 0;
}

module.exports = router;
