/* ============================================================
   app.js — Navigasi, Scroll Spy, Footer Year, Back to Top
   ============================================================ */

'use strict';

// --- Dynamic year in footer ---
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// --- Hamburger mobile menu ---
const hamburger  = document.getElementById('hamburger');
const mobileMenu = document.getElementById('mobileMenu');
const iconMenu   = document.getElementById('iconMenu');
const iconClose  = document.getElementById('iconClose');

function toggleMenu(open) {
  const isOpen = open !== undefined ? open : mobileMenu.classList.contains('hidden');
  mobileMenu.classList.toggle('hidden', !isOpen);
  iconMenu.classList.toggle('hidden', isOpen);
  iconClose.classList.toggle('hidden', !isOpen);
  hamburger.setAttribute('aria-expanded', String(isOpen));
}

hamburger.addEventListener('click', () => toggleMenu());

// Close menu when any mobile nav link is clicked
document.querySelectorAll('[data-menu]').forEach(link => {
  link.addEventListener('click', () => toggleMenu(false));
});

// Close menu on outside click
document.addEventListener('click', (e) => {
  if (!hamburger.contains(e.target) && !mobileMenu.contains(e.target)) {
    toggleMenu(false);
  }
});

// --- Scroll Spy (IntersectionObserver) ---
const sections  = document.querySelectorAll('main section[id]');
const navLinks  = document.querySelectorAll('.nav-link[href^="#"]');

const observerOptions = {
  root: null,
  rootMargin: '-20% 0px -70% 0px',
  threshold: 0,
};

const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const id = entry.target.getAttribute('id');
      navLinks.forEach(link => {
        const isActive = link.getAttribute('href') === `#${id}`;
        link.classList.toggle('active', isActive);
      });
    }
  });
}, observerOptions);

sections.forEach(section => observer.observe(section));

// --- Navbar shadow on scroll ---
const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
  navbar.style.boxShadow = window.scrollY > 20
    ? '0 1px 20px rgba(0,0,0,0.5)'
    : 'none';
}, { passive: true });

// --- Back to top ---
const backBtn = document.getElementById('backToTop');
if (backBtn) {
  backBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

// --- Copy to Clipboard ---
const copyToast = document.getElementById('copyToast');
let toastTimer;

function showToast(message) {
  if (!copyToast) return;
  copyToast.textContent = message;
  copyToast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => copyToast.classList.remove('show'), 2200);
}

document.querySelectorAll('.copy-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    const text = btn.dataset.copy;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      const label = btn.querySelector('.copy-label');
      if (label) {
        const original = label.textContent;
        label.textContent = 'Tersalin!';
        btn.classList.add('copied');
        setTimeout(() => {
          label.textContent = original;
          btn.classList.remove('copied');
        }, 1800);
      }
      showToast('✓ Email tersalin ke clipboard');
    } catch {
      showToast('Gagal menyalin — salin secara manual');
    }
  });
});
