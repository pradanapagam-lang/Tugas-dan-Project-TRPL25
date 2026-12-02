/* ============================================================
   modal-viewer.js — CV Viewer & Certificate Lightbox
   ============================================================ */

'use strict';

// --- Helpers ---
function openModal(dialog) {
  dialog.classList.add('is-open');
  document.body.style.overflow = 'hidden';
  // Move focus to first focusable element inside
  const firstFocusable = dialog.querySelector(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  if (firstFocusable) firstFocusable.focus();
}

function closeModal(dialog) {
  dialog.classList.remove('is-open');
  document.body.style.overflow = '';
}

// Trap focus within an open modal
function trapFocus(dialog, event) {
  if (!dialog.classList.contains('is-open')) return;
  const focusable = Array.from(
    dialog.querySelectorAll(
      'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    )
  );
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last  = focusable[focusable.length - 1];

  if (event.key === 'Tab') {
    if (event.shiftKey) {
      if (document.activeElement === first) {
        event.preventDefault();
        last.focus();
      }
    } else {
      if (document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }
}

// Close on backdrop (outside panel) click
function handleBackdropClick(dialog, event) {
  if (event.target === dialog) closeModal(dialog);
}

// Close on Escape
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  [cvModal, certModal].forEach(m => {
    if (m && m.classList.contains('is-open')) closeModal(m);
  });
});

// ============================================================
//  CV MODAL
// ============================================================
const cvModal     = document.getElementById('cvModal');
const closeCVBtn  = document.getElementById('closeCVModal');
const navCVBtn    = document.getElementById('navCVBtn');
const heroCVBtn   = document.getElementById('heroCVBtn');
const mobileCVBtn = document.getElementById('mobileCVBtn');

function openCVModal() {
  if (!cvModal) return;
  openModal(cvModal);
}

[navCVBtn, heroCVBtn, mobileCVBtn].forEach(btn => {
  if (btn) btn.addEventListener('click', openCVModal);
});

if (closeCVBtn) closeCVBtn.addEventListener('click', () => closeModal(cvModal));
if (cvModal) {
  cvModal.addEventListener('click', (e) => handleBackdropClick(cvModal, e));
  cvModal.addEventListener('keydown', (e) => trapFocus(cvModal, e));
}

// ============================================================
//  CERTIFICATE LIGHTBOX MODAL
// ============================================================
const certModal      = document.getElementById('certModal');
const closeCertBtn   = document.getElementById('closeCertModal');
const certModalTitle = document.getElementById('certModalTitle');
const certModalIssuer= document.getElementById('certModalIssuer');
const certModalImg   = document.getElementById('certModalImg');

document.addEventListener('click', (event) => {
  const card = event.target.closest('.cert-card');
  if (card && card.dataset.certImg) openCertModal(card);
});

document.addEventListener('keydown', (event) => {
  const card = event.target.closest('.cert-card');
  if (card && card.dataset.certImg && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    openCertModal(card);
  }
});

function openCertModal(card) {
  if (!certModal) return;
  const title  = card.dataset.certTitle  || 'Sertifikat';
  const issuer = card.dataset.certIssuer || '';
  const imgSrc = card.dataset.certImg    || '';

  if (certModalTitle)  certModalTitle.textContent  = title;
  if (certModalIssuer) certModalIssuer.textContent = issuer;
  if (certModalImg) {
    certModalImg.src = imgSrc;
    certModalImg.alt = title;
  }

  openModal(certModal);
}

if (closeCertBtn) closeCertBtn.addEventListener('click', () => closeModal(certModal));
if (certModal) {
  certModal.addEventListener('click', (e) => handleBackdropClick(certModal, e));
  certModal.addEventListener('keydown', (e) => trapFocus(certModal, e));
}
