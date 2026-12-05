'use strict';
const express = require('express');
const db      = require('../../db/database');
const { statsLimiter } = require('../../middleware/rateLimiter');
const asyncHandler = require('../../middleware/asyncHandler');

const router = express.Router();

router.post('/view', statsLimiter, asyncHandler(async (req, res) => {
  const requestedPath = req.body?.path;
  if (requestedPath !== undefined &&
      (typeof requestedPath !== 'string' || !requestedPath.startsWith('/') ||
       requestedPath.startsWith('//') || requestedPath.length > 100)) {
    return res.status(400).json({ error: 'Path halaman tidak valid.' });
  }
  const pagePath = requestedPath || '/';
  const today = new Date().toISOString().slice(0, 10);
  await db.run(`
    INSERT INTO page_views (date, path, count) VALUES (?, ?, 1)
    ON CONFLICT(date, path) DO UPDATE SET count = page_views.count + 1
  `, [today, pagePath]);
  res.json({ recorded: true });
}));

router.get('/summary', asyncHandler(async (req, res) => {
  if (!req.session?.isAdmin) return res.status(401).json({ error: 'Unauthorized' });
  const totalViews    = (await db.get('SELECT SUM(count) as total FROM page_views'))?.total || 0;
  const totalDownloads = (await db.get('SELECT COUNT(*) as total FROM download_logs'))?.total || 0;
  const recentViews   = await db.all('SELECT date, SUM(count) as count FROM page_views GROUP BY date ORDER BY date DESC LIMIT 7');
  res.json({ totalViews, totalDownloads, recentViews });
}));

module.exports = router;
