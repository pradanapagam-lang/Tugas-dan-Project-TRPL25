'use strict';

const section = location.pathname.split('/')[2] || 'about';
const titles = {
  about: 'Tentang Saya',
  skills: 'Keahlian',
  projects: 'Proyek',
  certificates: 'Sertifikat',
  experiences: 'Pengalaman',
};
const editor = document.getElementById('editor');
const notice = document.getElementById('notice');
let csrfToken = '';
let records = [];
let currentAbout = null;

document.querySelectorAll('nav a').forEach((link) => {
  if (link.pathname === `/admin/${section}`) link.classList.add('active');
});

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function mediaUrl(value) {
  if (!value) return '';
  return /^https?:\/\//i.test(value) ? value : `/${value.replace(/^\/+/, '')}`;
}

function notify(message, failed) {
  notice.textContent = message;
  notice.className = `mb-4 rounded-lg border px-4 py-3 text-sm ${failed
    ? 'border-red-800 bg-red-950 text-red-300'
    : 'border-emerald-800 bg-emerald-950 text-emerald-300'}`;
}

async function request(url, options) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options && options.headers),
      ...(options && options.method && options.method !== 'GET' ? { 'X-CSRF-Token': csrfToken } : {}),
    },
  });
  if (response.status === 401) {
    location.href = '/admin/login';
    throw new Error('Sesi berakhir. Silakan masuk kembali.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || data.message || 'Permintaan gagal.');
  return data;
}

function field(name, label, value, type, required) {
  const inputType = type || 'text';
  return `<label class="block space-y-1.5"><span class="text-xs text-gray-400">${escapeHtml(label)}</span>
    <input class="field" name="${escapeHtml(name)}" type="${inputType}" value="${escapeHtml(value || '')}" ${required ? 'required' : ''}></label>`;
}

function textarea(name, label, value, required) {
  return `<label class="block space-y-1.5"><span class="text-xs text-gray-400">${escapeHtml(label)}</span>
    <textarea class="field min-h-28" name="${escapeHtml(name)}" ${required ? 'required' : ''}>${escapeHtml(value || '')}</textarea></label>`;
}

function orderField(value) {
  return field('display_order', 'Urutan tampil', value ?? 0, 'number');
}

async function initialize() {
  try {
    const token = await fetch('/admin/csrf', { credentials: 'same-origin' }).then(response => response.json());
    csrfToken = token.token;
    if (section === 'about') return loadAbout();
    if (section === 'skills') return loadSkills();
    if (!titles[section]) throw new Error('Halaman CMS tidak dikenal.');
    await loadRecords();
  } catch (error) {
    notify(error.message, true);
  }
}

async function loadAbout() {
  currentAbout = await request('/admin/about/data');
  editor.innerHTML = `<section class="card p-5">
    <h1 class="text-xl font-semibold mb-1">${titles.about}</h1>
    <p class="text-sm text-gray-400 mb-5">Ubah informasi yang ditampilkan pada halaman publik.</p>
    <form id="aboutForm" class="grid md:grid-cols-2 gap-4">
      ${field('full_name', 'Nama lengkap', currentAbout.full_name, 'text', true)}
      ${field('tagline', 'Tagline / subjudul', currentAbout.tagline, 'text', true)}
      ${field('domisili', 'Domisili', currentAbout.domisili, 'text', true)}
      ${field('availability', 'Status ketersediaan', currentAbout.availability, 'text', true)}
      ${field('public_email', 'Email publik', currentAbout.public_email, 'email', true)}
      ${field('whatsapp', 'WhatsApp / telepon', currentAbout.whatsapp)}
      ${field('github_url', 'URL GitHub', currentAbout.github_url, 'url')}
      ${field('linkedin_url', 'URL LinkedIn', currentAbout.linkedin_url, 'url')}
      <div class="md:col-span-2">${textarea('bio_paragraph_1', 'Bio paragraf 1', currentAbout.bio_paragraph_1, true)}</div>
      <div class="md:col-span-2">${textarea('bio_paragraph_2', 'Bio paragraf 2', currentAbout.bio_paragraph_2)}</div>
      <div class="md:col-span-2"><button class="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-black">Simpan profil</button></div>
    </form>
  </section>
  <section class="card p-5">
    <h2 class="font-semibold mb-3">Foto profil</h2>
    <div class="flex flex-wrap items-center gap-4">
      <img id="profilePreview" src="${escapeHtml(mediaUrl(currentAbout.photo_path) || '/Asset/gambar_1.jpg')}" alt="Pratinjau foto profil" class="w-24 h-24 rounded-lg object-cover border border-gray-700">
      <form id="photoForm" class="flex flex-wrap items-end gap-3">
        <label class="text-xs text-gray-400">JPG, PNG, atau WebP (maks. 2 MB)
          <input class="field mt-1" name="photo" type="file" accept=".jpg,.jpeg,.png,.webp" required>
        </label>
        <button class="rounded-lg border border-gray-600 px-4 py-2 text-sm">Unggah foto</button>
      </form>
    </div>
  </section>`;

  document.getElementById('aboutForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await request('/admin/about/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      notify('Profil berhasil disimpan.');
    } catch (error) { notify(error.message, true); }
  });
  document.getElementById('photoForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const data = await request('/admin/about/photo', { method: 'POST', body: new FormData(event.currentTarget) });
      const separator = data.photo_url.includes('?') ? '&' : '?';
      document.getElementById('profilePreview').src = `${data.photo_url}${separator}t=${Date.now()}`;
      notify('Foto profil berhasil diperbarui.');
    } catch (error) { notify(error.message, true); }
  });
}

async function loadSkills() {
  const categories = await request('/admin/skills/data');
  editor.innerHTML = `<section class="card p-5">
    <h1 class="text-xl font-semibold">${titles.skills}</h1>
    <form id="newCategory" class="mt-4 grid sm:grid-cols-[1fr_150px_auto] gap-3 items-end">
      ${field('label', 'Label kategori', '', 'text', true)}${orderField(0)}
      <button class="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-black">Tambah kategori</button>
    </form>
  </section>
  <div class="space-y-4">${categories.map(category => `<section class="card p-5" data-category="${category.id}">
    <form class="categoryForm grid sm:grid-cols-[1fr_140px_auto_auto] gap-3 items-end">
      ${field('label', 'Label kategori', category.label, 'text', true)}${orderField(category.display_order)}
      <button class="rounded-lg border border-gray-600 px-3 py-2 text-sm">Simpan kategori</button>
      <button type="button" class="deleteCategory rounded-lg border border-red-900 px-3 py-2 text-sm text-red-300">Hapus kategori</button>
    </form>
    <div class="mt-4 space-y-2">${category.items.map(item => `<form class="itemForm grid sm:grid-cols-[1fr_120px_auto_auto] gap-2 items-end" data-item="${item.id}">
      ${field('name', 'Nama keahlian', item.name, 'text', true)}${orderField(item.display_order)}
      <button class="rounded-lg border border-gray-600 px-3 py-2 text-sm">Simpan</button>
      <button type="button" class="deleteItem rounded-lg border border-red-900 px-3 py-2 text-sm text-red-300">Hapus</button>
    </form>`).join('')}</div>
    <form class="newItem mt-4 grid sm:grid-cols-[1fr_120px_auto] gap-2 items-end">
      ${field('name', 'Item keahlian baru', '', 'text', true)}${orderField(category.items.length)}
      <button class="rounded-lg border border-emerald-700 px-3 py-2 text-sm text-emerald-300">Tambah item</button>
    </form>
  </section>`).join('')}</div>`;

  editor.querySelector('#newCategory').addEventListener('submit', (event) =>
    submitJson(event, '/admin/skills/category', 'POST', loadSkills));
  editor.querySelectorAll('.categoryForm').forEach(form => form.addEventListener('submit', (event) => {
    const id = form.closest('[data-category]').dataset.category;
    submitJson(event, `/admin/skills/category/${id}`, 'PUT', loadSkills);
  }));
  editor.querySelectorAll('.newItem').forEach(form => form.addEventListener('submit', (event) => {
    const id = form.closest('[data-category]').dataset.category;
    const values = Object.fromEntries(new FormData(form));
    values.category_id = id;
    submitJson(event, '/admin/skills/item', 'POST', loadSkills, values);
  }));
  editor.querySelectorAll('.itemForm').forEach(form => form.addEventListener('submit', (event) => {
    submitJson(event, `/admin/skills/item/${form.dataset.item}`, 'PUT', loadSkills);
  }));
  editor.querySelectorAll('.deleteCategory').forEach(button => button.addEventListener('click', () => {
    const card = button.closest('[data-category]');
    confirmDelete('Hapus kategori beserta seluruh itemnya?', `/admin/skills/category/${card.dataset.category}`, loadSkills);
  }));
  editor.querySelectorAll('.deleteItem').forEach(button => button.addEventListener('click', () => {
    const id = button.closest('[data-item]').dataset.item;
    confirmDelete('Hapus item keahlian ini?', `/admin/skills/item/${id}`, loadSkills);
  }));
}

async function loadRecords() {
  records = await request(`/admin/${section}/data`);
  editor.innerHTML = `<section class="card p-5">
    <h1 class="text-xl font-semibold mb-4">${titles[section]}</h1>
    <form id="recordForm" class="grid md:grid-cols-2 gap-4" data-id="">
      ${recordFields({})}
      <div class="md:col-span-2 flex gap-2">
        <button class="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-black">Simpan</button>
        <button type="button" id="resetForm" class="rounded-lg border border-gray-600 px-4 py-2 text-sm">Bersihkan</button>
      </div>
    </form>
  </section>
  <section class="space-y-3">${records.map(record => `<article class="card p-4 flex flex-wrap items-center justify-between gap-3">
    <div><h2 class="font-semibold">${escapeHtml(record.title)}</h2>
      <p class="mt-1 text-xs text-gray-400">${escapeHtml(record.year || record.repo_label || record.issuer || '')} · urutan ${record.display_order}</p>
      <p class="mt-1 text-xs ${record.is_visible === 0 ? 'text-amber-300' : 'text-emerald-300'}">${record.is_visible === 0 ? 'Disembunyikan' : 'Ditampilkan'}</p>
    </div>
    <div class="flex gap-2"><button type="button" class="editRecord rounded-lg border border-gray-600 px-3 py-2 text-sm" data-id="${record.id}">Edit</button>
      <button type="button" class="deleteRecord rounded-lg border border-red-900 px-3 py-2 text-sm text-red-300" data-id="${record.id}">Hapus</button></div>
  </article>`).join('')}</section>`;

  const form = document.getElementById('recordForm');
  form.addEventListener('submit', saveRecord);
  document.getElementById('resetForm').addEventListener('click', () => {
    form.reset();
    form.dataset.id = '';
    form.querySelector('button[type="submit"],button:not([type])').textContent = 'Simpan';
  });
  editor.querySelectorAll('.editRecord').forEach(button => button.addEventListener('click', () => {
    const record = records.find(item => item.id === Number(button.dataset.id));
    form.dataset.id = record.id;
    Object.entries(record).forEach(([key, value]) => {
      const input = form.elements.namedItem(key);
      if (!input) return;
      if (key === 'stack' || key === 'tags') input.value = (value || []).join(', ');
      else if (key === 'is_visible') input.checked = Number(value) === 1;
      else if (input.type !== 'file') input.value = value ?? '';
    });
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  editor.querySelectorAll('.deleteRecord').forEach(button => button.addEventListener('click', () => {
    confirmDelete(`Hapus ${titles[section].toLowerCase()} ini?`, `/admin/${section}/${button.dataset.id}`, loadRecords);
  }));
}

function recordFields(record) {
  if (section === 'projects') return `
    ${field('title', 'Judul proyek', record.title, 'text', true)}
    ${field('repo_label', 'Label repositori', record.repo_label)}
    ${field('repo_url', 'URL repositori', record.repo_url, 'url', true)}
    ${field('demo_url', 'URL live demo', record.demo_url, 'url')}
    <div class="md:col-span-2">${textarea('problem', 'Latar masalah', record.problem)}</div>
    <div class="md:col-span-2">${textarea('solution', 'Peran dan solusi', record.solution)}</div>
    ${field('stack', 'Tech stack (pisahkan dengan koma)', record.stack?.join(', '))}
    ${orderField(record.display_order)}
    ${imageField(record.image_path)}
    ${visibilityField(record.is_visible)}`;
  if (section === 'certificates') return `
    ${field('title', 'Nama sertifikat', record.title, 'text', true)}
    ${field('issuer', 'Instansi penerbit', record.issuer)}
    ${field('year', 'Tahun (YYYY)', record.year, 'number', false)}
    ${orderField(record.display_order)}
    <div class="md:col-span-2">${textarea('description', 'Deskripsi singkat', record.description)}</div>
    ${imageField(record.image_path)}
    ${visibilityField(record.is_visible)}`;
  return `
    ${field('title', 'Judul / peran', record.title, 'text', true)}
    ${field('year', 'Tahun (YYYY)', record.year, 'number', true)}
    ${field('tags', 'Tag (pisahkan dengan koma)', record.tags?.join(', '))}
    ${orderField(record.display_order)}
    <div class="md:col-span-2">${textarea('description', 'Deskripsi', record.description)}</div>`;
}

function imageField(path) {
  return `<label class="block space-y-1.5"><span class="text-xs text-gray-400">Gambar (JPG/PNG/WebP)</span>
    <input class="field" name="image" type="file" accept=".jpg,.jpeg,.png,.webp">
    ${path ? `<span class="block text-xs text-gray-500">Gambar saat ini: ${escapeHtml(path)}</span>` : ''}</label>`;
}

function visibilityField(value) {
  return `<label class="flex items-center gap-2 text-sm text-gray-300"><input name="is_visible" type="checkbox" value="1" ${value === undefined || Number(value) === 1 ? 'checked' : ''}> Tampilkan di halaman publik</label>`;
}

async function saveRecord(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  if (form.elements.namedItem('is_visible')) data.set('is_visible', form.elements.namedItem('is_visible').checked ? '1' : '0');
  const id = form.dataset.id;
  try {
    await request(id ? `/admin/${section}/${id}` : `/admin/${section}`, {
      method: id ? 'PUT' : 'POST',
      body: data,
    });
    notify(`${titles[section]} berhasil disimpan.`);
    await loadRecords();
  } catch (error) { notify(error.message, true); }
}

async function submitJson(event, url, method, reload, override) {
  event.preventDefault();
  const values = override || Object.fromEntries(new FormData(event.currentTarget));
  try {
    await request(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
    notify('Perubahan berhasil disimpan.');
    await reload();
  } catch (error) { notify(error.message, true); }
}

async function confirmDelete(message, url, reload) {
  if (!window.confirm(message)) return;
  try {
    await request(url, { method: 'DELETE' });
    notify('Data berhasil dihapus.');
    await reload();
  } catch (error) { notify(error.message, true); }
}

document.getElementById('logout').addEventListener('click', async () => {
  try {
    await request('/admin/logout', { method: 'POST' });
    location.href = '/admin/login';
  } catch (error) { notify(error.message, true); }
});

initialize();
