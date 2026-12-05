'use strict';
const nodemailer = require('nodemailer');

let transporter = null;

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function getTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
  return transporter;
}

exports.sendContactEmail = async ({ name, email, message }) => {
  const transport = getTransporter();
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeMessage = escapeHtml(message);
  await transport.sendMail({
    from: `"Portfolio Contact" <${process.env.EMAIL_USER}>`,
    to: process.env.EMAIL_TO || 'hakimpradanan22@gmail.com',
    replyTo: email,
    subject: `[Portfolio] Pesan dari ${name}`,
    text: `Nama: ${name}\nEmail: ${email}\n\nPesan:\n${message}`,
    html: `
      <div style="font-family:sans-serif;max-width:560px">
        <h2 style="color:#10B981;margin-bottom:4px">Pesan Baru dari Portfolio</h2>
        <hr style="border-color:#1F2937"/>
        <p><strong>Nama:</strong> ${safeName}</p>
        <p><strong>Email:</strong> <a href="mailto:${safeEmail}">${safeEmail}</a></p>
        <p><strong>Pesan:</strong></p>
        <p style="background:#111827;color:#F9FAFB;padding:1rem;border-radius:8px;white-space:pre-wrap">${safeMessage}</p>
        <hr style="border-color:#1F2937"/>
        <small style="color:#6B7280">Pesan ini dikirim dari formulir kontak web portofolio Rifki Hakim Pradana.</small>
      </div>
    `,
  });
};
