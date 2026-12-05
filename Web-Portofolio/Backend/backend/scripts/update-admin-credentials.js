'use strict';
require('dotenv').config();

const bcrypt = require('bcryptjs');
const db = require('../db/database');

const username = (process.env.ADMIN_USERNAME || '').trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;

async function updateCredentials() {
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    throw new Error('ADMIN_USERNAME harus terdiri dari 3–32 karakter: huruf, angka, titik, garis bawah, atau tanda hubung.');
  }
  if (typeof password !== 'string' || password.length < 10) {
    throw new Error('ADMIN_PASSWORD wajib memiliki minimal 10 karakter.');
  }

  await db.initialize();
  const result = await db.run(`
    UPDATE admin_credentials
    SET username = ?, password_hash = ?
    WHERE id = 1
  `, [username, bcrypt.hashSync(password, 10)]);

  if (!result.changes) throw new Error('Akun admin belum ada di database.');
  console.log('Username dan password admin berhasil diperbarui.');
}

updateCredentials()
  .catch(error => {
    console.error('Gagal memperbarui kredensial admin:', error.message);
    process.exitCode = 1;
  })
  .finally(() => db.close());
