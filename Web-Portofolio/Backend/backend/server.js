'use strict';
require('dotenv').config();

const express  = require('express');
const cookieSession = require('cookie-session');
const helmet   = require('helmet');
const cors     = require('cors');
const path     = require('path');
const crypto   = require('crypto');
const fs       = require('fs');
const db       = require('./db/database');

const app = express();
const isProduction = process.env.NODE_ENV === 'production';
if (isProduction && !process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET wajib diatur di lingkungan produksi.');
}

// ============================================================
// MIDDLEWARE
// ============================================================
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.tailwindcss.com", "https://fonts.googleapis.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://fonts.gstatic.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "blob:", "https://*.public.blob.vercel-storage.com"],
      frameSrc: ["'self'"],
      objectSrc: ["'self'"],
    },
  },
}));

app.use(cors({
  origin: false,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (isProduction) app.set('trust proxy', 1);
const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
app.use(cookieSession({
  name: 'portfolio.session',
  keys: [sessionSecret],
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax',
  maxAge: 2 * 60 * 60 * 1000, // 2 jam
}));
app.use((req, res, next) => {
  db.initialize().then(() => next(), next);
});
app.use(require('./middleware/csrf'));

// ============================================================
// STATIC FILES
// ============================================================
// Serve portfolio frontend (parent directory)
const frontendDir = path.resolve(__dirname, '..');
const uploadsDir = process.env.UPLOAD_DIR
  ? path.resolve(__dirname, process.env.UPLOAD_DIR)
  : path.join(__dirname, 'uploads');
app.use((req, res, next) => {
  if (req.path.toLowerCase() === '/backend' || req.path.toLowerCase().startsWith('/backend/')) {
    return res.sendStatus(404);
  }
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(req.path).toLowerCase();
  } catch {
    return res.sendStatus(400);
  }
  if (decodedPath === '/asset/cv.pdf') {
    if (!isProduction) {
      return res.redirect(302, '/api/download/cv?inline=1');
    }
  }
  next();
});
if (!isProduction) {
  app.use('/uploads', express.static(uploadsDir), (req, res) => res.sendStatus(404));
}
app.use('/Asset', express.static(path.join(frontendDir, 'Asset')), (req, res) => res.sendStatus(404));
if (!isProduction || fs.existsSync(path.join(frontendDir, 'index.html'))) {
  app.use(express.static(frontendDir, { index: 'index.html' }));
}

// ============================================================
// API ROUTES
// ============================================================
const contentRouter = require('./routes/api/content');
app.use('/api/content',  contentRouter);
app.use('/api/contact',  require('./routes/api/contact'));
app.use('/api/download', require('./routes/api/download'));
app.use('/api/stats',    require('./routes/api/stats'));

// ============================================================
// ADMIN ROUTES
// ============================================================
const adminRouter = require('./routes/admin/index');
app.use('/admin',               adminRouter);
app.use('/admin/about',         require('./routes/admin/about'));
app.use('/admin/skills',        require('./routes/admin/skills'));
app.use('/admin/projects',      require('./routes/admin/projects'));
app.use('/admin/certificates',  require('./routes/admin/certificates'));
app.use('/admin/experiences',   require('./routes/admin/experiences'));

app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found.' }));

// ============================================================
// CATCH-ALL — SPA fallback
// ============================================================
app.get('*', (req, res) => {
  // Admin 404
  if (req.path.startsWith('/admin')) {
    return res.status(404).send('Admin route not found.');
  }
  // Frontend SPA
  const indexPath = path.join(frontendDir, 'index.html');
  if (fs.existsSync(indexPath)) return res.sendFile(indexPath);
  res.sendStatus(404);
});

// ============================================================
// GLOBAL ERROR HANDLER
// ============================================================
app.use((err, req, res, next) => {
  console.error('[Error]', err.message);
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Ukuran file terlalu besar.' });
  }
  if (err.name === 'MulterError') {
    return res.status(400).json({ error: 'Permintaan unggah file tidak valid.' });
  }
  if (err.message && err.message.includes('Hanya file gambar')) {
    return res.status(400).json({ error: err.message });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Format JSON tidak valid.' });
  }
  res.status(500).json({ error: 'Internal server error.' });
});

// ============================================================
// START
// ============================================================
const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`\n🚀 Portfolio Backend berjalan di http://localhost:${PORT}`);
    console.log(`   Frontend : http://localhost:${PORT}`);
    console.log(`   Admin    : http://localhost:${PORT}/admin`);
    console.log(`   API Docs : http://localhost:${PORT}/api/content\n`);
  });
}

module.exports = app;
