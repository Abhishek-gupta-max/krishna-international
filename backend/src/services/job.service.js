'use strict';

const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const sharp = require('sharp');
const ApiError = require('../utils/ApiError');
const { slugify } = require('../utils/helpers');
const { transaction } = require('../config/database');
const jobRepository = require('../repositories/job.repository');
const { JOB_IMAGE_DIR } = require('../middlewares/upload');
const { mapJob } = require('../models');

async function uniqueSlug(title, country, excludeId = 0) {
  const base = slugify(`${title} ${country}`) || 'job';
  let slug = base;
  let n = 2;
  while (await jobRepository.slugExists(slug, excludeId)) {
    slug = `${base}-${n}`;
    n += 1;
  }
  return slug;
}

/** Map rows and attach eligibility criteria in one extra query. */
async function withEligibility(rows, opts = {}) {
  const byJob = await jobRepository.eligibilityFor(rows.map((r) => r.id));
  return rows.map((r) => mapJob(r, { ...opts, eligibility: byJob.get(r.id) || [] }));
}

// ---------- Public ----------
async function listPublic(filters) {
  const offset = (filters.page - 1) * filters.limit;
  const { rows, total } = await jobRepository.listPublic({ ...filters, offset });
  return { items: rows.map((r) => mapJob(r)), total };
}

async function hiring() {
  const { current, upcoming } = await jobRepository.hiring(6);
  return { current: current.map((r) => mapJob(r)), upcoming: upcoming.map((r) => mapJob(r)) };
}

async function publicFilters() {
  return jobRepository.publicFilters();
}

async function getPublic(slug) {
  const job = await jobRepository.findPublicBySlug(slug);
  if (!job) throw ApiError.notFound('This vacancy is no longer available.');
  const [mapped] = await withEligibility([job]);
  return mapped;
}

// ---------- Admin ----------
async function listAdmin(filters) {
  const offset = (filters.page - 1) * filters.limit;
  const { rows, total } = await jobRepository.listAdmin({ ...filters, offset });
  return { items: rows.map((r) => mapJob(r, { admin: true })), total };
}

async function getAdmin(id) {
  const job = await jobRepository.findById(id);
  if (!job) throw ApiError.notFound('Job not found.');
  const [mapped] = await withEligibility([job], { admin: true });
  return mapped;
}

function splitEligibility(data) {
  const { eligibility, ...job } = data;
  const items = (eligibility || []).filter((e) => e && e.label && e.value);
  return { job, items, hasEligibility: eligibility !== undefined };
}

async function create(data, adminId) {
  const { job, items } = splitEligibility(data);
  const slug = await uniqueSlug(job.title, job.country);
  const id = await transaction(async (conn) => {
    const newId = await jobRepository.create({ ...job, slug }, adminId, conn);
    await jobRepository.replaceEligibility(conn, newId, items);
    return newId;
  });
  return getAdmin(id);
}

async function update(id, data, adminId) {
  const existing = await jobRepository.findById(id);
  if (!existing) throw ApiError.notFound('Job not found.');
  const { job, items, hasEligibility } = splitEligibility(data);
  const changes = { ...job };
  if (job.title !== existing.title || job.country !== existing.country) {
    changes.slug = await uniqueSlug(job.title, job.country, id);
  }
  await transaction(async (conn) => {
    await jobRepository.update(id, changes, adminId, conn);
    if (hasEligibility) await jobRepository.replaceEligibility(conn, id, items);
  });
  return getAdmin(id);
}

async function setStatus(id, status, adminId) {
  const existing = await jobRepository.findById(id);
  if (!existing) throw ApiError.notFound('Job not found.');
  await jobRepository.update(id, { status }, adminId);
  return getAdmin(id);
}

async function setActive(id, isActive, adminId) {
  const existing = await jobRepository.findById(id);
  if (!existing) throw ApiError.notFound('Job not found.');
  await jobRepository.update(id, { isActive }, adminId);
  return getAdmin(id);
}

async function removeImageFile(name) {
  if (!name) return;
  const filePath = path.resolve(JOB_IMAGE_DIR, path.basename(name));
  if (filePath.startsWith(JOB_IMAGE_DIR)) await fsp.unlink(filePath).catch(() => {});
}

/** Re-encode the uploaded banner to WebP (max 1600px wide), strip metadata, replace any previous image. */
async function setImage(id, file, adminId) {
  const existing = await jobRepository.findById(id);
  if (!existing) {
    await fsp.unlink(file.path).catch(() => {});
    throw ApiError.notFound('Job not found.');
  }
  const name = `${Date.now()}-${crypto.randomBytes(10).toString('hex')}.webp`;
  try {
    await sharp(file.path).rotate().resize({ width: 1600, height: 1000, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(JOB_IMAGE_DIR, name));
  } catch {
    throw ApiError.unprocessable('The image could not be processed. Please upload a valid JPG, PNG or WEBP.');
  } finally {
    await fsp.unlink(file.path).catch(() => {});
  }
  await jobRepository.update(id, { imagePath: name }, adminId);
  await removeImageFile(existing.image_path);
  return getAdmin(id);
}

async function removeImage(id, adminId) {
  const existing = await jobRepository.findById(id);
  if (!existing) throw ApiError.notFound('Job not found.');
  await jobRepository.update(id, { imagePath: null }, adminId);
  await removeImageFile(existing.image_path);
  return getAdmin(id);
}

async function remove(id, adminId) {
  const existing = await jobRepository.findById(id);
  if (!existing) throw ApiError.notFound('Job not found.');
  await jobRepository.softDelete(id, adminId);
  return { id, title: existing.title };
}

module.exports = {
  listPublic,
  hiring,
  publicFilters,
  getPublic,
  listAdmin,
  getAdmin,
  create,
  update,
  setStatus,
  setActive,
  setImage,
  removeImage,
  remove,
};
