'use strict';
const Database = require('better-sqlite3');
const path     = require('path');
const bcrypt   = require('bcryptjs');

const DB_PATH = process.env.DB_PATH
  ? path.resolve(__dirname, '..', process.env.DB_PATH)
  : path.join(__dirname, 'portfolio.db');

require('fs').mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);

// WAL mode for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ============================================================
// SCHEMA MIGRATION
// ============================================================
db.exec(`
  -- Tentang Saya
  CREATE TABLE IF NOT EXISTS about_config (
    id              INTEGER PRIMARY KEY CHECK (id = 1),
    full_name       TEXT NOT NULL DEFAULT 'Rifki Hakim Pradana',
    tagline         TEXT DEFAULT 'D4 Teknologi Rekayasa Perangkat Lunak / Frontend Developer',
    bio_paragraph_1 TEXT DEFAULT 'Mahasiswa aktif D4 Teknologi Rekayasa Perangkat Lunak di Politeknik Kelapa Sawit Citra Widya Edukasi (Poltek CWE). Minat utama saya berada di ranah pengembangan antarmuka web yang berfokus pada keterbacaan kode, aksesibilitas pengguna, serta konsistensi desain komponen.',
    bio_paragraph_2 TEXT DEFAULT 'Saya percaya portofolio terbaik dibangun dari kejujuran teknis—bukan animasi berlebihan atau frasa hiperbolis—melainkan dari kode yang dapat dibaca, diaudit, dan dijalankan.',
    domisili        TEXT DEFAULT 'Cibuntu, Kab. Bekasi',
    availability    TEXT DEFAULT 'Tersedia untuk Magang & Kolaborasi Proyek (2026)',
    github_url      TEXT DEFAULT 'https://github.com/',
    linkedin_url    TEXT DEFAULT 'https://www.linkedin.com/in/rifki-hakim-pradana-211325387',
    public_email    TEXT DEFAULT 'hakimpradanan22@gmail.com',
    whatsapp        TEXT DEFAULT '085882601600',
    photo_path      TEXT DEFAULT NULL,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Kategori Keahlian
  CREATE TABLE IF NOT EXISTS skill_categories (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    label         TEXT NOT NULL,
    display_order INTEGER DEFAULT 0,
    created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Item Keahlian
  CREATE TABLE IF NOT EXISTS skill_items (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id   INTEGER NOT NULL REFERENCES skill_categories(id) ON DELETE CASCADE,
    name          TEXT NOT NULL,
    display_order INTEGER DEFAULT 0,
    created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Proyek
  CREATE TABLE IF NOT EXISTS projects (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    repo_label    TEXT,
    title         TEXT NOT NULL,
    problem       TEXT,
    solution      TEXT,
    stack         TEXT DEFAULT '[]',
    repo_url      TEXT,
    demo_url      TEXT,
    image_path    TEXT,
    display_order INTEGER DEFAULT 0,
    is_visible    INTEGER DEFAULT 1,
    created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Sertifikat
  CREATE TABLE IF NOT EXISTS certificates (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    title         TEXT NOT NULL,
    issuer        TEXT,
    year          INTEGER,
    image_path    TEXT,
    description   TEXT,
    display_order INTEGER DEFAULT 0,
    is_visible    INTEGER DEFAULT 1,
    created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Pengalaman
  CREATE TABLE IF NOT EXISTS experiences (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    year          INTEGER NOT NULL,
    title         TEXT NOT NULL,
    description   TEXT,
    tags          TEXT DEFAULT '[]',
    display_order INTEGER DEFAULT 0,
    created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Statistik kunjungan
  CREATE TABLE IF NOT EXISTS page_views (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    date  DATE NOT NULL,
    path  TEXT NOT NULL DEFAULT '/',
    count INTEGER NOT NULL DEFAULT 1,
    UNIQUE(date, path)
  );

  -- Log unduhan CV
  CREATE TABLE IF NOT EXISTS download_logs (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    file_name     TEXT NOT NULL,
    ip_hash       TEXT,
    user_agent    TEXT,
    downloaded_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Admin credentials (hanya 1 baris)
  CREATE TABLE IF NOT EXISTS admin_credentials (
    id            INTEGER PRIMARY KEY CHECK (id = 1),
    username      TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL
  );
`);

const adminColumns = db.prepare('PRAGMA table_info(admin_credentials)').all();
if (!adminColumns.some(column => column.name === 'username')) {
  db.exec("ALTER TABLE admin_credentials ADD COLUMN username TEXT NOT NULL DEFAULT 'admin'");
}
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_credentials_username ON admin_credentials(username)');

// ============================================================
// SEED DATA (hanya jika tabel masih kosong)
// ============================================================
function seed() {
  // About
  const about = db.prepare('SELECT id FROM about_config WHERE id = 1').get();
  if (!about) {
    db.prepare(`INSERT INTO about_config (id) VALUES (1)`).run();
  }

  // Admin password
  const admin = db.prepare('SELECT id FROM admin_credentials WHERE id = 1').get();
  if (!admin) {
    const username = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
      throw new Error('ADMIN_USERNAME harus terdiri dari 3–32 karakter: huruf, angka, titik, garis bawah, atau tanda hubung.');
    }
    if (typeof password !== 'string' || password.length < 10) {
      throw new Error('ADMIN_PASSWORD wajib diatur dan memiliki minimal 10 karakter.');
    }
    const hash = bcrypt.hashSync(password, 10);
    db.prepare('INSERT INTO admin_credentials (id, username, password_hash) VALUES (1, ?, ?)').run(username, hash);
    console.log('[DB] Kredensial admin awal berhasil dibuat dari environment.');
  }

  // Skill Categories
  const catCount = db.prepare('SELECT COUNT(*) as c FROM skill_categories').get().c;
  if (catCount === 0) {
    const insertCat  = db.prepare('INSERT INTO skill_categories (label, display_order) VALUES (?, ?)');
    const insertItem = db.prepare('INSERT INTO skill_items (category_id, name, display_order) VALUES (?, ?, ?)');
    const cats = [
      { label: '[CORE_LANGUAGES]', items: ['HTML5 Semantic Elements', 'CSS3 / Flexbox & Grid', 'JavaScript ES6+', 'Dasar Pemrograman'] },
      { label: '[FRAMEWORKS_TOOLS]', items: ['Tailwind CSS', 'Git & GitHub', 'VS Code & DevTools', 'Figma (konseptual)'] },
      { label: '[ENGINEERING_PRACTICES]', items: ['Responsive Web Design', 'Aksesibilitas WCAG AA', 'Web Performance & WebP', 'Semantic SEO'] },
      { label: '[LEADERSHIP_COLLAB]', items: ['Team Leadership', 'Delegasi & Koordinasi', 'Time Management', 'Dokumentasi Teknis'] },
    ];
    cats.forEach((cat, ci) => {
      const { lastInsertRowid } = insertCat.run(cat.label, ci);
      cat.items.forEach((item, ii) => insertItem.run(lastInsertRowid, item, ii));
    });
  }

  // Projects
  const projCount = db.prepare('SELECT COUNT(*) as c FROM projects').get().c;
  if (projCount === 0) {
    const ins = db.prepare(`INSERT INTO projects (repo_label,title,problem,solution,stack,repo_url,image_path,display_order) VALUES (?,?,?,?,?,?,?,?)`);
    const projs = [
      ['tubes-pemrograman-dasar / branch: main', 'Sistem Tugas Besar Pemrograman Dasar', 'Pengelolaan dan presentasi hasil tugas kelompok pemrograman yang memerlukan antarmuka terstruktur dan mudah dinavigasi.', 'Ketua kelompok sekaligus pengembang antarmuka—membangun struktur HTML semantik, menerapkan layout modular berbasis grid, dan mengintegrasikan logika interaksi dasar.', '["HTML5","CSS3","JavaScript"]', '#', 'Asset/gambar_1.jpg', 0],
      ['web-informatif-antarmuka / branch: main', 'Antarmuka Web Informatif', 'Penyajian konten informasi yang memerlukan tampilan bersih, hierarki tipografi yang jelas, dan tata letak responsif untuk berbagai ukuran layar.', 'Membangun halaman multi-section responsif menggunakan Tailwind CSS, memastikan navigasi yang mudah dan tata letak yang dapat diskalakan ke layar mobile.', '["HTML5","Tailwind CSS","Vanilla JS"]', '#', 'Asset/gambar_2.jpg', 1],
      ['landing-page-produk / branch: main', 'Halaman Landing Produk', 'Membutuhkan halaman perkenalan produk yang menarik secara visual, cepat dimuat, dan memandu pengunjung menuju konversi utama (CTA).', 'Merancang tata letak hero, feature section, dan CTA menggunakan CSS Grid dengan prinsip visual hierarchy dan tipografi terstruktur.', '["HTML5","CSS3","JavaScript"]', '#', 'Asset/gambar-3.jpg', 2],
      ['sistem-informasi-sederhana / branch: main', 'Sistem Informasi Sederhana', 'Keperluan untuk menampilkan dan mengelola kumpulan data secara statis dengan antarmuka yang mudah digunakan tanpa overhead backend kompleks.', 'Membangun antarmuka tabel data responsif dengan fitur pencarian dan penyaringan berbasis JavaScript murni—tanpa dependensi library eksternal.', '["HTML5","Tailwind CSS","Vanilla JS"]', '#', 'Asset/gambar_4.jpg', 3],
    ];
    projs.forEach(p => ins.run(...p));
  }

  // Certificates
  const certCount = db.prepare('SELECT COUNT(*) as c FROM certificates').get().c;
  if (certCount === 0) {
    const ins = db.prepare(`INSERT INTO certificates (title,issuer,year,image_path,description,display_order) VALUES (?,?,?,?,?,?)`);
    ins.run('Kepanitiaan LKTI Nettas 2026', 'Panitia LKTI Nettas', 2026, 'Asset/gambar-3.jpg', 'Koordinasi alur lomba, perumusan regulasi, penilaian, dan administrasi peserta.', 0);
    ins.run('Study Banding DPM Poltek CWE & DPM SV IPB', 'DPM Poltek CWE', 2026, 'Asset/gambar_2.jpg', 'Dokumentasi kegiatan, live report Instagram, dan kolaborasi produksi konten.', 1);
    ins.run('Ketua Kelompok Tugas Besar Pemrograman Dasar', 'Prodi TRPL, Poltek CWE', 2025, 'Asset/gambar_4.jpg', 'Memimpin tim pengerjaan tugas besar: pendelegasian modul, koordinasi teknis, manajemen deadline.', 2);
  }

  // Experiences
  const expCount = db.prepare('SELECT COUNT(*) as c FROM experiences').get().c;
  if (expCount === 0) {
    const ins = db.prepare(`INSERT INTO experiences (year,title,description,tags,display_order) VALUES (?,?,?,?,?)`);
    ins.run(2026, 'Panitia — LKTI Nettas 2026', 'Berperan dalam perumusan regulasi lomba karya tulis ilmiah, koordinasi alur penilaian juri, serta pengelolaan administrasi peserta dari awal pendaftaran hingga pengumuman pemenang.', '["Manajemen Acara","Koordinasi Tim","Administrasi"]', 0);
    ins.run(2026, 'Panitia — Study Banding DPM Poltek CWE & DPM SV IPB', 'Bertanggung jawab atas dokumentasi kegiatan studi banding antar lembaga kemahasiswaan, produksi laporan langsung (live report) di platform media sosial Instagram, serta kolaborasi lintas institusi dalam penyusunan konten kegiatan.', '["Dokumentasi","Media Sosial","Kolaborasi Lintas Kampus"]', 1);
    ins.run(2025, 'Ketua Kelompok — Tugas Besar Pemrograman Dasar', 'Memimpin kelompok dalam pengerjaan tugas besar mata kuliah Pemrograman Dasar: melakukan pendelegasian modul pengembangan, mengatur siklus review kode antar anggota, serta memastikan integrasi seluruh komponen sebelum batas waktu pengumpulan.', '["Team Leadership","Delegasi Tugas","Pemrograman Dasar"]', 2);
  }
}

seed();

module.exports = db;
