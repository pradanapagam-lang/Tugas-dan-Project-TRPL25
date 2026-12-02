'use strict';

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = text;
  return element;
}

function append(parent, ...children) {
  children.forEach(child => {
    if (child) parent.append(child);
  });
  return parent;
}

function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function renderSkills(categories) {
  const grid = document.querySelector('#keahlian .grid');
  if (!grid) return;
  grid.replaceChildren();
  categories.forEach(category => {
    const card = node('article', 'skill-card');
    const header = node('div', 'skill-card-header');
    append(header, node('span', 'font-mono text-xs text-link', category.label));
    const list = node('ul', 'space-y-2 mt-4');
    (category.items || []).forEach(item => list.append(node('li', 'skill-item', item.name)));
    append(card, header, list);
    grid.append(card);
  });
}

function renderProjects(projects) {
  const grid = document.querySelector('#proyek .grid');
  if (!grid) return;
  grid.replaceChildren();
  projects.forEach(project => {
    const card = node('article', 'project-card');
    const imageWrap = node('div', 'project-img-wrap');
    if (project.image_url) {
      const image = node('img', 'project-img');
      image.src = project.image_url;
      image.alt = `Tangkapan layar ${project.title}`;
      image.loading = 'lazy';
      imageWrap.append(image, node('div', 'project-img-overlay'));
    }

    const body = node('div', 'project-body');
    append(body,
      node('div', 'font-mono text-xs text-muted mb-3', `repo: ${project.repo_label || project.title}`),
      node('h3', 'text-base font-semibold text-[#F9FAFB] mb-2', project.title)
    );
    const problem = node('div', 'project-meta-row');
    append(problem, node('span', 'project-meta-label', 'Masalah:'), node('p', 'project-meta-text', project.problem));
    const solution = node('div', 'project-meta-row mt-2');
    append(solution, node('span', 'project-meta-label', 'Peran & Solusi:'), node('p', 'project-meta-text', project.solution));
    const badges = node('div', 'flex flex-wrap gap-2 mt-4');
    (project.stack || []).forEach(technology => badges.append(node('span', 'tech-badge', technology)));
    const links = node('div', 'flex flex-wrap gap-3 mt-5');
    if (isHttpUrl(project.repo_url)) {
      const repoLink = node('a', 'project-link-btn', 'Lihat Repositori');
      repoLink.href = project.repo_url;
      repoLink.target = '_blank';
      repoLink.rel = 'noopener noreferrer';
      links.append(repoLink);
    }
    if (isHttpUrl(project.demo_url)) {
      const demoLink = node('a', 'project-link-btn', 'Live Demo');
      demoLink.href = project.demo_url;
      demoLink.target = '_blank';
      demoLink.rel = 'noopener noreferrer';
      links.append(demoLink);
    }
    append(body, problem, solution, badges, links);
    append(card, imageWrap, body);
    grid.append(card);
  });
}

function renderCertificates(certificates) {
  const grid = document.querySelector('#sertifikat .grid');
  if (!grid) return;
  grid.replaceChildren();
  certificates.forEach(certificate => {
    const card = node('article', 'cert-card');
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', `Lihat sertifikat ${certificate.title}`);
    card.dataset.certTitle = certificate.title;
    card.dataset.certIssuer = [certificate.issuer, certificate.year].filter(Boolean).join(' · ');
    card.dataset.certImg = certificate.image_url || '';
    const preview = node('div', 'cert-preview');
    if (certificate.image_url) {
      const image = node('img', 'cert-thumb');
      image.src = certificate.image_url;
      image.alt = certificate.title;
      image.loading = 'lazy';
      append(preview, image, node('div', 'cert-preview-overlay', 'Lihat Sertifikat'));
    }
    const body = node('div', 'cert-body');
    append(body,
      node('h3', 'text-sm font-semibold text-[#F9FAFB]', certificate.title),
      node('div', 'font-mono text-xs text-muted mt-1', [certificate.issuer, certificate.year].filter(Boolean).join(' · ')),
      node('p', 'mt-3 text-xs text-muted leading-relaxed', certificate.description)
    );
    append(card, preview, body);
    grid.append(card);
  });
}

function renderExperiences(experiences) {
  const list = document.querySelector('#pengalaman .space-y-10');
  if (!list) return;
  list.replaceChildren();
  experiences.forEach(experience => {
    const item = node('article', 'relative timeline-item');
    const tags = node('div', 'flex flex-wrap gap-2 mt-3');
    (experience.tags || []).forEach(tag => tags.append(node('span', 'exp-tag', tag)));
    append(item,
      node('div', 'timeline-dot'),
      node('div', 'font-mono text-xs text-link mb-1', experience.year),
      node('h3', 'text-sm font-semibold text-[#F9FAFB]', experience.title),
      node('p', 'text-xs text-muted mt-1 leading-relaxed max-w-lg', experience.description),
      tags
    );
    list.append(item);
  });
}

function renderAbout(about, content) {
  if (!about) return;
  const name = document.getElementById('heroName');
  const tagline = document.getElementById('heroTagline');
  const availability = document.getElementById('availabilityText');
  if (name) name.textContent = about.full_name;
  if (tagline) tagline.textContent = about.tagline;
  if (availability) availability.textContent = about.availability;

  const bioParagraphs = document.querySelectorAll('#tentang .lg\\:col-span-3 > p');
  if (bioParagraphs[0]) bioParagraphs[0].textContent = about.bio_paragraph_1 || '';
  if (bioParagraphs[1]) bioParagraphs[1].textContent = about.bio_paragraph_2 || '';
  const photo = document.getElementById('profilePhoto');
  if (photo) photo.alt = `Foto profil ${about.full_name}`;
  if (photo && about.photo_url) {
    photo.src = about.photo_url;
  }
  const chips = document.querySelectorAll('#tentang .info-chip span:last-child');
  if (chips[0]) chips[0].textContent = about.domisili || '';
  if (chips[2]) chips[2].textContent = about.availability || '';
  const stats = document.querySelectorAll('#tentang .grid.grid-cols-3 > div:first-child .text-2xl');
  if (stats[0]) stats[0].textContent = `${content.projects.length}+`;

  const github = document.querySelector('#beranda a[aria-label="GitHub"]');
  const linkedin = document.querySelector('#beranda a[aria-label="LinkedIn"]');
  const contactLinkedin = document.querySelector('#kontak a[href*="linkedin.com"]');
  const emailLinks = document.querySelectorAll('a[href^="mailto:"]');
  if (github && isHttpUrl(about.github_url)) github.href = about.github_url;
  if (linkedin && isHttpUrl(about.linkedin_url)) linkedin.href = about.linkedin_url;
  if (contactLinkedin && isHttpUrl(about.linkedin_url)) {
    contactLinkedin.href = about.linkedin_url;
    contactLinkedin.textContent = about.linkedin_url.replace(/^https?:\/\/(www\.)?linkedin\.com/i, '');
  }
  emailLinks.forEach(link => {
    link.href = `mailto:${about.public_email}`;
    if (link.closest('#kontak')) link.textContent = about.public_email;
  });
  const copyButton = document.querySelector('.copy-btn');
  if (copyButton) copyButton.dataset.copy = about.public_email;
  const copyright = document.getElementById('copyrightName');
  if (copyright) copyright.textContent = about.full_name;

  const phoneLink = document.querySelector('#kontak a[href^="https://wa.me/"]');
  if (phoneLink && about.whatsapp) {
    const digits = about.whatsapp.replace(/\D/g, '');
    phoneLink.href = `https://wa.me/${digits.startsWith('0') ? `62${digits.slice(1)}` : digits}`;
    phoneLink.textContent = about.whatsapp;
  }
}

async function loadPortfolioContent() {
  try {
    const response = await fetch('/api/content');
    if (!response.ok) throw new Error(`Content API returned ${response.status}`);
    const content = await response.json();
    renderAbout(content.about, content);
    renderSkills(content.skill_categories || []);
    renderProjects(content.projects || []);
    renderCertificates(content.certificates || []);
    renderExperiences(content.experiences || []);
  } catch (error) {
    console.error('[Portfolio] Gagal memuat konten dinamis:', error);
  }
}

async function recordPageView() {
  try {
    const response = await fetch('/api/stats/view', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: location.pathname }),
    });
    if (!response.ok) console.warn('[Portfolio] Statistik kunjungan tidak tercatat.');
  } catch (error) {
    console.warn('[Portfolio] Gagal menghubungi endpoint statistik:', error);
  }
}

const contactForm = document.getElementById('contactForm');
if (contactForm) {
  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const status = document.getElementById('contactStatus');
    const button = contactForm.querySelector('button[type="submit"]');
    status.textContent = 'Mengirim pesan…';
    button.disabled = true;
    try {
      const payload = Object.fromEntries(new FormData(contactForm));
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) {
        const detail = result.errors?.map(error => error.msg).join(' ') || result.message || 'Pesan tidak dapat dikirim.';
        throw new Error(detail);
      }
      contactForm.reset();
      status.textContent = result.message || 'Pesan berhasil dikirim.';
    } catch (error) {
      status.textContent = error.message || 'Terjadi kesalahan. Silakan coba lagi.';
    } finally {
      button.disabled = false;
    }
  });
}

loadPortfolioContent();
recordPageView();
