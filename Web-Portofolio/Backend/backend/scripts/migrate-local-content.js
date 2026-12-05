'use strict';
require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });
process.env.SKIP_ADMIN_SEED = '1';

const fs = require('fs/promises');
const path = require('path');
const { randomBytes } = require('crypto');
const Database = require('better-sqlite3');
const { put, del } = require('@vercel/blob');
const { Pool } = require('pg');
const cloudDb = require('../db/database');

const backendRoot = path.resolve(__dirname, '..');
const localDbPath = process.env.DB_PATH
  ? path.resolve(backendRoot, process.env.DB_PATH)
  : path.join(backendRoot, 'db', 'portfolio.db');
const localUploadsRoot = process.env.UPLOAD_DIR
  ? path.resolve(backendRoot, process.env.UPLOAD_DIR)
  : path.join(backendRoot, 'uploads');
const tables = [
  'about_config',
  'skill_categories',
  'skill_items',
  'projects',
  'certificates',
  'experiences',
  'page_views',
  'download_logs',
];
const mediaColumns = [
  ['about_config', 'photo_path', 'profile'],
  ['projects', 'image_path', 'projects'],
  ['certificates', 'image_path', 'certificates'],
];

function contentTypeFor(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  return {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
  }[extension];
}

async function uploadLocalImage(relativePath, folder, uploadedBlobs) {
  if (!relativePath || !relativePath.startsWith(`uploads/${folder}/`)) return relativePath;
  const filename = path.basename(relativePath);
  if (path.posix.dirname(relativePath) !== `uploads/${folder}` || filename !== relativePath.split('/').pop()) {
    throw new Error(`Jalur upload lokal tidak valid: ${relativePath}`);
  }
  const filePath = path.join(localUploadsRoot, folder, filename);
  const contentType = contentTypeFor(filePath);
  if (!contentType) throw new Error(`Tipe file upload tidak didukung: ${relativePath}`);

  const fileBuffer = await fs.readFile(filePath);
  const blob = await put(`${folder}/${randomBytes(12).toString('hex')}${path.extname(filePath)}`, fileBuffer, {
    access: 'public',
    addRandomSuffix: false,
    contentType,
    token: process.env.BLOB_READ_WRITE_TOKEN,
  });
  uploadedBlobs.push(blob.url);
  return blob.url;
}

async function main() {
  if (process.env.MIGRATE_LOCAL_CONTENT !== '1') {
    throw new Error('Set MIGRATE_LOCAL_CONTENT=1 untuk mengonfirmasi pemindahan konten lokal.');
  }
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL) {
    throw new Error('DATABASE_URL atau POSTGRES_URL wajib diatur secara lokal.');
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error('BLOB_READ_WRITE_TOKEN wajib diatur secara lokal.');
  }

  const localDb = new Database(localDbPath, { readonly: true });
  const content = Object.fromEntries(tables.map(table => [
    table,
    localDb.prepare(`SELECT * FROM ${table}`).all(),
  ]));
  localDb.close();

  const uploadedBlobs = [];
  const pool = new Pool({ connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL, max: 1 });
  try {
    await cloudDb.initialize();

    for (const [table, column, folder] of mediaColumns) {
      for (const row of content[table]) {
        row[column] = await uploadLocalImage(row[column], folder, uploadedBlobs);
      }
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `TRUNCATE TABLE skill_items, skill_categories, projects, certificates, experiences, page_views, download_logs
         RESTART IDENTITY CASCADE`
      );
      await client.query('DELETE FROM about_config');

      for (const table of tables) {
        for (const row of content[table]) {
          const entries = Object.entries(row);
          const columns = entries.map(([column]) => `"${column}"`).join(', ');
          const placeholders = entries.map((_, index) => `$${index + 1}`).join(', ');
          const values = entries.map(([column, value]) => {
            if ((column === 'stack' || column === 'tags') && typeof value === 'string') {
              return JSON.stringify(JSON.parse(value || '[]'));
            }
            return value;
          });
          await client.query(
            `INSERT INTO "${table}" (${columns}) VALUES (${placeholders})`,
            values
          );
        }
      }

      for (const table of tables.filter(table => table !== 'about_config')) {
        await client.query(
          `SELECT setval(pg_get_serial_sequence('"${table}"', 'id'),
            GREATEST(COALESCE((SELECT MAX(id) FROM "${table}"), 1), 1),
            EXISTS (SELECT 1 FROM "${table}"))`
        );
      }
      await client.query('COMMIT');
      console.log(`Konten berhasil dipindahkan (${tables.reduce((sum, table) => sum + content[table].length, 0)} baris). Kredensial admin produksi tidak diubah.`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    for (const url of uploadedBlobs) {
      try {
        await del(url, { token: process.env.BLOB_READ_WRITE_TOKEN });
      } catch (cleanupError) {
        console.error('[Migration] Blob sementara gagal dibersihkan:', cleanupError.message);
      }
    }
    throw error;
  } finally {
    await pool.end();
    await cloudDb.close();
  }
}

main().catch(error => {
  console.error('[Migration] Gagal memindahkan konten:', error.message);
  process.exitCode = 1;
});
