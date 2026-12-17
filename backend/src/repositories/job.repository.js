'use strict';

const { query } = require('../config/database');
const { likeTerm } = require('../utils/helpers');

/**
 * Effective hiring status in SQL: an 'upcoming' job with auto_open set becomes
 * 'current' on its expected hiring date (Schedule Upcoming Jobs).
 */
const HIRING = `(CASE WHEN j.status = 'upcoming' AND j.auto_open = 1 AND j.expected_hiring_date IS NOT NULL
  AND j.expected_hiring_date <= UTC_DATE() THEN 'current' ELSE j.status END)`;

/** Open for applications: current hiring, active, and the deadline (if any) has not passed. */
const CURRENT_WHERE = `${HIRING} = 'current' AND (j.application_deadline IS NULL OR j.application_deadline >= UTC_DATE())`;
const UPCOMING_WHERE = `${HIRING} = 'upcoming'`;
const VISIBLE = 'j.deleted_at IS NULL AND j.is_active = 1';
const PUBLIC_WHERE = `${VISIBLE} AND ((${CURRENT_WHERE}) OR (${UPCOMING_WHERE}))`;

async function listPublic({ search, country, category, industry, experience, status, featured, limit, offset }) {
  const where = [PUBLIC_WHERE];
  const params = [];
  if (search) {
    where.push('(j.title LIKE ? OR j.description LIKE ? OR j.industry LIKE ? OR j.category LIKE ?)');
    const t = likeTerm(search);
    params.push(t, t, t, t);
  }
  if (country) { where.push('j.country = ?'); params.push(country); }
  if (category) { where.push('(j.category = ? OR j.industry = ?)'); params.push(category, category); }
  if (industry) { where.push('j.industry = ?'); params.push(industry); }
  // "My experience" filter: jobs whose minimum experience is at most the visitor's years.
  if (experience !== undefined && experience !== null && experience !== '') {
    where.push('(j.experience_min IS NULL OR j.experience_min <= ?)');
    params.push(Number(experience));
  }
  if (status === 'current') where.push(CURRENT_WHERE);
  if (status === 'upcoming') where.push(UPCOMING_WHERE);
  if (featured) where.push('j.is_featured = 1');

  const whereSql = where.join(' AND ');
  const [rows, [{ total }]] = await Promise.all([
    query(
      `SELECT j.* FROM jobs j WHERE ${whereSql}
       ORDER BY (${HIRING} = 'current') DESC, j.is_featured DESC, COALESCE(j.published_at, j.created_at) DESC, j.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    ),
    query(`SELECT COUNT(*) AS total FROM jobs j WHERE ${whereSql}`, params),
  ]);
  return { rows, total };
}

/** Jobs for the Current Hiring / Upcoming Hiring popups and home sections. */
async function hiring(limit = 6) {
  const [current, upcoming] = await Promise.all([
    query(
      `SELECT j.* FROM jobs j WHERE ${VISIBLE} AND ${CURRENT_WHERE}
       ORDER BY j.is_featured DESC, COALESCE(j.application_deadline, '9999-12-31') ASC, j.id DESC LIMIT ?`,
      [limit]
    ),
    query(
      `SELECT j.* FROM jobs j WHERE ${VISIBLE} AND ${UPCOMING_WHERE}
       ORDER BY COALESCE(j.expected_hiring_date, '9999-12-31') ASC, j.id DESC LIMIT ?`,
      [limit]
    ),
  ]);
  return { current, upcoming };
}

async function publicFilters() {
  const [countries, categories] = await Promise.all([
    query(`SELECT DISTINCT j.country AS value FROM jobs j WHERE ${PUBLIC_WHERE} ORDER BY j.country`),
    query(`SELECT DISTINCT COALESCE(NULLIF(j.category, ''), j.industry) AS value FROM jobs j WHERE ${PUBLIC_WHERE} ORDER BY value`),
  ]);
  return {
    countries: countries.map((r) => r.value),
    categories: categories.map((r) => r.value),
    // kept for older clients
    industries: categories.map((r) => r.value),
  };
}

async function findPublicBySlug(slug) {
  const rows = await query(`SELECT j.* FROM jobs j WHERE j.slug = ? AND ${PUBLIC_WHERE} LIMIT 1`, [slug]);
  return rows[0] || null;
}

/** Only jobs currently accepting applications. */
async function findOpenById(id) {
  const rows = await query(`SELECT j.* FROM jobs j WHERE j.id = ? AND ${VISIBLE} AND ${CURRENT_WHERE} LIMIT 1`, [id]);
  return rows[0] || null;
}

async function listAdmin({ search, status, limit, offset }) {
  const where = ['j.deleted_at IS NULL'];
  const params = [];
  if (search) {
    where.push('(j.title LIKE ? OR j.country LIKE ? OR j.industry LIKE ? OR j.category LIKE ? OR j.employer_name LIKE ?)');
    const t = likeTerm(search);
    params.push(t, t, t, t, t);
  }
  if (status) { where.push('j.status = ?'); params.push(status); }
  const whereSql = where.join(' AND ');

  const [rows, [{ total }]] = await Promise.all([
    query(
      `SELECT j.*,
        (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.deleted_at IS NULL) AS applications_count
       FROM jobs j WHERE ${whereSql}
       ORDER BY j.updated_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    ),
    query(`SELECT COUNT(*) AS total FROM jobs j WHERE ${whereSql}`, params),
  ]);
  return { rows, total };
}

async function findById(id) {
  const rows = await query(
    `SELECT j.*,
      (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.deleted_at IS NULL) AS applications_count
     FROM jobs j WHERE j.id = ? AND j.deleted_at IS NULL LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function slugExists(slug, excludeId = 0) {
  const rows = await query('SELECT id FROM jobs WHERE slug = ? AND id <> ? LIMIT 1', [slug, excludeId]);
  return rows.length > 0;
}

const COLUMNS = {
  title: 'title',
  slug: 'slug',
  employerName: 'employer_name',
  country: 'country',
  city: 'city',
  industry: 'industry',
  category: 'category',
  employmentType: 'employment_type',
  experience: 'experience',
  experienceMin: 'experience_min',
  qualification: 'qualification',
  skills: 'skills',
  ageCriteria: 'age_criteria',
  genderCriteria: 'gender_criteria',
  languages: 'languages',
  documents: 'documents',
  passportRequired: 'passport_required',
  salary: 'salary',
  currency: 'currency',
  vacancies: 'vacancies',
  description: 'description',
  requirements: 'requirements',
  benefits: 'benefits',
  accommodation: 'accommodation',
  food: 'food',
  workingHours: 'working_hours',
  contractDuration: 'contract_duration',
  status: 'status',
  isActive: 'is_active',
  isFeatured: 'is_featured',
  applicationDeadline: 'application_deadline',
  jobStartDate: 'job_start_date',
  jobEndDate: 'job_end_date',
  expectedHiringDate: 'expected_hiring_date',
  autoOpen: 'auto_open',
  imagePath: 'image_path',
  instructions: 'instructions',
};
const BOOLEAN_KEYS = new Set(['isFeatured', 'isActive', 'autoOpen', 'passportRequired']);

function toColumns(data) {
  const cols = [];
  const vals = [];
  for (const [key, col] of Object.entries(COLUMNS)) {
    if (data[key] !== undefined) {
      cols.push(col);
      vals.push(BOOLEAN_KEYS.has(key) ? (data[key] ? 1 : 0) : data[key]);
    }
  }
  return { cols, vals };
}

const isLive = (status) => status === 'current' || status === 'upcoming';

async function create(data, adminId, conn) {
  const run = conn ? (sql, p) => conn.query(sql, p).then(([r]) => r) : query;
  const { cols, vals } = toColumns(data);
  const publishedAt = isLive(data.status) ? ', published_at' : '';
  const result = await run(
    `INSERT INTO jobs (${cols.join(', ')}, created_by, updated_by${publishedAt})
     VALUES (${cols.map(() => '?').join(', ')}, ?, ?${publishedAt ? ', UTC_TIMESTAMP()' : ''})`,
    [...vals, adminId, adminId]
  );
  return result.insertId;
}

async function update(id, data, adminId, conn) {
  const run = conn ? (sql, p) => conn.query(sql, p).then(([r]) => r) : query;
  const { cols, vals } = toColumns(data);
  const sets = cols.map((c) => `${c} = ?`);
  sets.push('updated_by = ?');
  // Stamp published_at the first time a job goes live.
  if (isLive(data.status)) sets.push('published_at = COALESCE(published_at, UTC_TIMESTAMP())');
  await run(`UPDATE jobs SET ${sets.join(', ')} WHERE id = ? AND deleted_at IS NULL`, [...vals, adminId, id]);
}

async function softDelete(id, adminId) {
  // Free the slug so a future job can reuse it.
  await query(
    "UPDATE jobs SET deleted_at = UTC_TIMESTAMP(), status = 'closed', slug = CONCAT(slug, '--deleted-', id), updated_by = ? WHERE id = ? AND deleted_at IS NULL",
    [adminId, id]
  );
}

// ---------- Eligibility ----------
async function eligibilityFor(jobIds) {
  if (!jobIds.length) return new Map();
  const rows = await query(
    `SELECT job_id, label, value FROM job_eligibility WHERE job_id IN (${jobIds.map(() => '?').join(',')})
     ORDER BY job_id, sort_order, id`,
    jobIds
  );
  const byJob = new Map();
  for (const r of rows) {
    if (!byJob.has(r.job_id)) byJob.set(r.job_id, []);
    byJob.get(r.job_id).push(r);
  }
  return byJob;
}

async function replaceEligibility(conn, jobId, items) {
  await conn.query('DELETE FROM job_eligibility WHERE job_id = ?', [jobId]);
  if (!items.length) return;
  await conn.query(
    `INSERT INTO job_eligibility (job_id, label, value, sort_order) VALUES ${items.map(() => '(?, ?, ?, ?)').join(', ')}`,
    items.flatMap((it, i) => [jobId, it.label, it.value, i])
  );
}

async function stats() {
  const [row] = await query(
    `SELECT COUNT(*) AS total,
            SUM(${VISIBLE} AND ${CURRENT_WHERE}) AS current_count,
            SUM(${VISIBLE} AND ${UPCOMING_WHERE}) AS upcoming_count,
            SUM(j.status = 'closed') AS closed_count,
            SUM(j.status = 'draft') AS draft_count
     FROM jobs j WHERE j.deleted_at IS NULL`
  );
  const n = (v) => Number(v) || 0;
  return {
    total: n(row.total),
    current: n(row.current_count),
    upcoming: n(row.upcoming_count),
    closed: n(row.closed_count),
    draft: n(row.draft_count),
    active: n(row.current_count),
  };
}

async function recent(limit = 5) {
  return query(
    `SELECT j.*,
      (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.deleted_at IS NULL) AS applications_count
     FROM jobs j WHERE j.deleted_at IS NULL ORDER BY j.created_at DESC, j.id DESC LIMIT ?`,
    [limit]
  );
}

async function sitemapEntries() {
  return query(`SELECT j.slug, j.updated_at FROM jobs j WHERE ${PUBLIC_WHERE} ORDER BY j.published_at DESC LIMIT 1000`);
}

module.exports = {
  listPublic,
  hiring,
  publicFilters,
  findPublicBySlug,
  findOpenById,
  // Back-compat name used by older callers: only jobs open for applications.
  findPublicById: findOpenById,
  listAdmin,
  findById,
  slugExists,
  create,
  update,
  softDelete,
  eligibilityFor,
  replaceEligibility,
  stats,
  recent,
  sitemapEntries,
};
