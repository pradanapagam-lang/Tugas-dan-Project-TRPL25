'use strict';
const express = require('express');
const path = require('path');
const auth = require('../../middleware/auth');
const { projectUpload } = require('../../middleware/upload');
const db = require('../../db/database');
const contentRouter = require('../api/content');
const asyncHandler = require('../../middleware/asyncHandler');
const { deleteImage, saveImage } = require('../../services/blobStorage');

const router = express.Router();
const viewPath = path.join(__dirname, '..', '..', 'views', 'admin', 'cms.html');

router.get('/', auth, (req, res) => res.sendFile(viewPath));

router.get('/data', auth, asyncHandler(async (req, res) => {
  const rows = await db.all('SELECT * FROM projects ORDER BY display_order ASC, id ASC');
  res.json(rows.map(project => ({
    ...project,
    stack: Array.isArray(project.stack) ? project.stack : JSON.parse(project.stack || '[]'),
  })));
}));

router.post('/', auth, projectUpload.single('image'), asyncHandler(async (req, res) => {
  const validationError = validateProject(req.body);
  if (validationError) return res.status(400).json({ error: validationError });

  const { repo_label, title, problem, solution, stack, repo_url, demo_url, display_order, is_visible } = req.body;
  const imagePath = req.file ? await saveImage(req.file, 'projects') : null;
  try {
    await db.run(`
      INSERT INTO projects (repo_label,title,problem,solution,stack,repo_url,demo_url,image_path,display_order,is_visible)
      VALUES (?,?,?,?,?,?,?,?,?,?)
    `, [
      text(repo_label), title.trim(), text(problem), text(solution),
      JSON.stringify(parseTags(stack)), repo_url.trim(), text(demo_url) || null,
      imagePath, parseOrder(display_order), is_visible === '0' ? 0 : 1
    ]);
  } catch (error) {
    if (imagePath) {
      try {
        await deleteImage(imagePath, 'projects');
      } catch (cleanupError) {
        console.error('[Upload] Gagal membersihkan gambar proyek setelah penyimpanan gagal:', cleanupError.message);
      }
    }
    throw error;
  }
  contentRouter.invalidate();
  res.json({ success: true });
}));

router.put('/:id', auth, projectUpload.single('image'), asyncHandler(async (req, res) => {
  const validationError = validateProject(req.body);
  if (validationError) return res.status(400).json({ error: validationError });

  const current = await db.get('SELECT image_path FROM projects WHERE id=?', [req.params.id]);
  if (!current) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
  const { repo_label, title, problem, solution, stack, repo_url, demo_url, display_order, is_visible } = req.body;
  const imagePath = req.file ? await saveImage(req.file, 'projects') : current.image_path;
  try {
    await db.run(`
      UPDATE projects SET repo_label=?,title=?,problem=?,solution=?,stack=?,repo_url=?,demo_url=?,
        image_path=?,display_order=?,is_visible=?,updated_at=CURRENT_TIMESTAMP WHERE id=?
    `, [
      text(repo_label), title.trim(), text(problem), text(solution),
      JSON.stringify(parseTags(stack)), repo_url.trim(), text(demo_url) || null,
      imagePath, parseOrder(display_order), is_visible === '0' ? 0 : 1, req.params.id
    ]);
  } catch (error) {
    if (req.file && imagePath) {
      try {
        await deleteImage(imagePath, 'projects');
      } catch (cleanupError) {
        console.error('[Upload] Gagal membersihkan gambar proyek setelah penyimpanan gagal:', cleanupError.message);
      }
    }
    throw error;
  }
  if (req.file && current.image_path) await deleteImage(current.image_path, 'projects');
  contentRouter.invalidate();
  res.json({ success: true });
}));

router.delete('/:id', auth, asyncHandler(async (req, res) => {
  const current = await db.get('SELECT image_path FROM projects WHERE id=?', [req.params.id]);
  if (!current) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
  await db.run('DELETE FROM projects WHERE id=?', [req.params.id]);
  if (current.image_path) await deleteImage(current.image_path, 'projects');
  contentRouter.invalidate();
  res.json({ success: true });
}));

function validateProject(data) {
  if (typeof data.title !== 'string' || !data.title.trim()) return 'Judul proyek wajib diisi.';
  if (!isHttpUrl(data.repo_url)) return 'Link repositori harus berupa URL HTTP/HTTPS yang valid.';
  if (data.demo_url && !isHttpUrl(data.demo_url)) return 'Link demo harus berupa URL HTTP/HTTPS yang valid.';
  return null;
}

function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function parseTags(value) {
  return typeof value === 'string'
    ? value.split(',').map(tag => tag.trim()).filter(Boolean)
    : [];
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function parseOrder(value) {
  const order = Number(value);
  return Number.isInteger(order) && order >= 0 ? order : 0;
}

module.exports = router;
