'use strict';

const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const { put, del } = require('@vercel/blob');

const EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};
const uploadRoot = process.env.UPLOAD_DIR
  ? path.resolve(__dirname, '..', process.env.UPLOAD_DIR)
  : path.join(__dirname, '..', 'uploads');

async function saveImage(file, folder) {
  const extension = EXTENSIONS[file.mimetype];
  if (!extension) throw new Error('Tipe gambar tidak didukung.');

  const filename = `${crypto.randomBytes(12).toString('hex')}${extension}`;
  if (process.env.NODE_ENV === 'production') {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      throw new Error('BLOB_READ_WRITE_TOKEN wajib diatur untuk unggahan produksi.');
    }
    const blob = await put(`${folder}/${filename}`, file.buffer, {
      access: 'public',
      addRandomSuffix: false,
      contentType: file.mimetype,
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
    return blob.url;
  }

  const destination = path.join(uploadRoot, folder);
  await fs.mkdir(destination, { recursive: true });
  await fs.writeFile(path.join(destination, filename), file.buffer, { flag: 'wx' });
  return `uploads/${folder}/${filename}`;
}

async function deleteImage(imagePath, folder) {
  if (!imagePath) return;
  if (/^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\//i.test(imagePath)) {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      throw new Error('BLOB_READ_WRITE_TOKEN wajib diatur untuk menghapus gambar.');
    }
    await del(imagePath, { token: process.env.BLOB_READ_WRITE_TOKEN });
    return;
  }

  const prefix = `uploads/${folder}/`;
  if (!imagePath.startsWith(prefix)) return;
  const folderPath = path.resolve(uploadRoot, folder);
  const filePath = path.resolve(uploadRoot, imagePath.slice('uploads/'.length));
  if (!filePath.startsWith(`${folderPath}${path.sep}`)) return;
  await fs.rm(filePath, { force: true });
}

function publicImageUrl(imagePath) {
  if (!imagePath) return null;
  if (/^https?:\/\//i.test(imagePath)) return imagePath;
  if (/^(Asset|uploads)\//.test(imagePath)) return `/${imagePath.replace(/\\/g, '/')}`;
  return null;
}

module.exports = { deleteImage, publicImageUrl, saveImage };
