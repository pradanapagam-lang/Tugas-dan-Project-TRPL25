# Backend portofolio

## Menjalankan lokal

Gunakan Node.js 20 atau lebih baru. Dari PowerShell:

```powershell
Set-Location backend
npm install
Copy-Item .env.example .env
```

Edit `.env` sebelum menjalankan server:

- Ganti `SESSION_SECRET` dengan nilai acak minimal 32 karakter.
- Ganti `ADMIN_USERNAME` (3–32 karakter: huruf, angka, titik, underscore, atau hyphen) dan `ADMIN_PASSWORD` (minimal 10 karakter) dengan kredensial pilihan Anda. Password di-hash saat disimpan.
- Isi `EMAIL_USER` dan `EMAIL_PASS` menggunakan kredensial SMTP/App Password. Isi `EMAIL_TO` bila penerima bukan alamat default pemilik.

Lalu jalankan:

```powershell
npm run dev
```

Situs tersedia di `http://localhost:3000`, panel CMS di `/admin`, dan data konten di `/api/content`. Database SQLite berada di `backend/db/portfolio.db`; file upload berada di `backend/uploads/`.

Tanpa kredensial email, API kontak dengan sengaja mengembalikan `503` (tidak berpura-pura mengirim pesan). Untuk produksi, gunakan HTTPS dan volume/disk persisten untuk database serta berkas upload.

## Hosting di Vercel

Frontend dan backend berada dalam satu repository GitHub, tetapi dideploy sebagai dua project Vercel dengan root directory berbeda:

- Frontend: `Web-Portofolio/Frontend`
- Backend Express: `Web-Portofolio/Backend/backend` (**pilih folder `backend` di dalam `Backend`, bukan folder `Backend` saja**).

Backend lokal memakai SQLite, sedangkan backend produksi menggunakan Neon PostgreSQL dan Vercel Blob. Jangan mengunggah `.env`, database `db/*.db*`, `node_modules/`, atau file upload ke GitHub.

Project backend memakai preset **Express** dan `vercel.json` yang membangun `server.js` sebagai Vercel Function. Jika deployment lama gagal sangat awal dengan `Cannot read properties of undefined (reading 'fsPath')`, periksa **Settings → Build and Deployment → Root Directory** dan ubah nilainya menjadi `Web-Portofolio/Backend/backend`, lalu redeploy commit terbaru. Jangan mengatur Root Directory ke `Web-Portofolio/Backend` karena folder tersebut tidak memiliki `package.json` ataupun `server.js` pada level root.

Pada project backend, hubungkan Neon dan Vercel Blob dari Storage/Integrations. Pastikan environment tersedia untuk Production dan Preview:

- `DATABASE_URL` (atau `POSTGRES_URL`) dari Neon
- `BLOB_READ_WRITE_TOKEN` dari Vercel Blob
- `NODE_ENV=production`
- `SESSION_SECRET` acak minimal 32 karakter
- `ADMIN_USERNAME` dan `ADMIN_PASSWORD` produksi yang baru; password minimal 10 karakter
- `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_TO` bila formulir kontak perlu mengirim email

Biarkan Build Command dan Output Directory menggunakan pengaturan otomatis/default Vercel; jangan isi Build Command dengan `vercel build`. Vercel menginstal dependency dari `package-lock.json`, lalu `vercel.json` membangun Express sebagai Function. Upload admin disimpan ke Blob, database/session tidak bergantung pada filesystem Function.

Setelah project backend dibuat, tambahkan `vercel.json` di root frontend. Rewrites `/api/*`, `/admin`, dan `/admin/*` diarahkan ke domain project backend agar sesi CMS tetap melalui domain frontend yang sama. Gunakan URL backend production yang muncul di dashboard Vercel.

Untuk memindahkan konten SQLite dan file upload lokal ke Neon/Blob, isi `DATABASE_URL` dan `BLOB_READ_WRITE_TOKEN` pada `backend/.env` secara lokal, lalu jalankan:

```powershell
$env:MIGRATE_LOCAL_CONTENT = "1"
npm run migrate:content
Remove-Item Env:\MIGRATE_LOCAL_CONTENT
```

Script memindahkan konten, media, statistik, dan log unduhan; kredensial admin lokal sengaja tidak disalin. Database lokal tidak dihapus atau dimasukkan ke Git.

## Panel CMS

Login menggunakan username dan password dari `.env` saat akun admin pertama dibuat. Migrasi otomatis untuk database lama menambahkan username `admin` dan mempertahankan password hash yang sudah ada. Semua perubahan CMS memakai sesi admin dan token CSRF.

Jika database sudah berisi akun dan ingin mengganti username/password, edit `ADMIN_USERNAME` dan `ADMIN_PASSWORD` di `.env`, lalu jalankan dari folder `backend`:

```powershell
npm run admin:credentials
```

Perintah tersebut memperbarui kredensial admin tanpa menghapus konten CMS. Restart server setelahnya. Password baru tetap harus minimal 10 karakter.
