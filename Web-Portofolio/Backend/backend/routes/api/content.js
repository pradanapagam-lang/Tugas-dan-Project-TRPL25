'use strict';
const express = require('express');
const db      = require('../../db/database');
const asyncHandler = require('../../middleware/asyncHandler');
const { publicImageUrl } = require('../../services/blobStorage');

const router = express.Router();

// Simple in-memory cache: 60 seconds
let cache = null;
let cacheTime = 0;
const CACHE_TTL = 60 * 1000;

router.get('/', asyncHandler(async (req, res) => {
  const now = Date.now();
  const useMemoryCache = process.env.VERCEL !== '1';
  res.set('Cache-Control', 'no-store');
  if (useMemoryCache && cache && (now - cacheTime) < CACHE_TTL) {
    return res.json(cache);
  }

  const aboutRow = await db.get('SELECT * FROM about_config WHERE id = 1');
  const about = aboutRow ? {
    full_name: aboutRow.full_name,
    tagline: aboutRow.tagline,
    bio_paragraph_1: aboutRow.bio_paragraph_1,
    bio_paragraph_2: aboutRow.bio_paragraph_2,
    domisili: aboutRow.domisili,
    availability: aboutRow.availability,
    github_url: aboutRow.github_url,
    linkedin_url: aboutRow.linkedin_url,
    public_email: aboutRow.public_email,
    whatsapp: aboutRow.whatsapp,
    photo_url: publicImageUrl(aboutRow.photo_path),
  } : null;

  const categories = await db.all('SELECT * FROM skill_categories ORDER BY display_order ASC');
  const allItems   = await db.all('SELECT * FROM skill_items ORDER BY display_order ASC');
  const skill_categories = categories.map(cat => ({
    id: cat.id,
    label: cat.label,
    display_order: cat.display_order,
    items: allItems.filter(i => i.category_id === cat.id).map(item => ({
      id: item.id,
      name: item.name,
      display_order: item.display_order,
    })),
  }));

  const projectRows = await db.all(
    'SELECT * FROM projects WHERE is_visible = 1 ORDER BY display_order ASC'
  );
  const projects = projectRows.map(p => ({
    id: p.id,
    repo_label: p.repo_label,
    title: p.title,
    problem: p.problem,
    solution: p.solution,
    stack: Array.isArray(p.stack) ? p.stack : JSON.parse(p.stack || '[]'),
    repo_url: p.repo_url,
    demo_url: p.demo_url || null,
    image_url: publicImageUrl(p.image_path),
  }));

  const certificateRows = await db.all(
    'SELECT * FROM certificates WHERE is_visible = 1 ORDER BY display_order ASC'
  );
  const certificates = certificateRows.map(certificate => ({
    id: certificate.id,
    title: certificate.title,
    issuer: certificate.issuer,
    year: certificate.year,
    description: certificate.description,
    image_url: publicImageUrl(certificate.image_path),
  }));

  const experienceRows = await db.all(
    'SELECT * FROM experiences ORDER BY display_order ASC'
  );
  const experiences = experienceRows.map(experience => ({
    id: experience.id,
    year: experience.year,
    title: experience.title,
    description: experience.description,
    tags: Array.isArray(experience.tags) ? experience.tags : JSON.parse(experience.tags || '[]'),
  }));

  cache = { about, skill_categories, projects, certificates, experiences };
  cacheTime = now;

  res.json(cache);
}));

// Invalidate cache (called after admin updates)
router.invalidate = () => { cache = null; cacheTime = 0; };

module.exports = router;
