'use strict';

const jobService = require('../services/job.service');
const audit = require('../services/audit.service');
const { ok, created, paginationMeta } = require('../utils/response');

// ---- Public ----
async function listPublic(req, res) {
  const q = req.query;
  const { items, total } = await jobService.listPublic(q);
  ok(res, items, 'OK', paginationMeta(q.page, q.limit, total));
}

async function hiring(req, res) {
  ok(res, await jobService.hiring());
}

async function filters(req, res) {
  ok(res, await jobService.publicFilters());
}

async function getBySlug(req, res) {
  ok(res, await jobService.getPublic(req.params.slug));
}

// ---- Admin ----
async function listAdmin(req, res) {
  const q = req.query;
  const { items, total } = await jobService.listAdmin(q);
  ok(res, items, 'OK', paginationMeta(q.page, q.limit, total));
}

async function getById(req, res) {
  ok(res, await jobService.getAdmin(req.params.id));
}

async function create(req, res) {
  const job = await jobService.create(req.body, req.admin.id);
  await audit.record(req, 'create', 'job', job.id, { title: job.title, status: job.status });
  created(res, job, 'Job created');
}

async function update(req, res) {
  const job = await jobService.update(req.params.id, req.body, req.admin.id);
  await audit.record(req, 'update', 'job', job.id, { title: job.title, status: job.status });
  ok(res, job, 'Job updated');
}

async function setStatus(req, res) {
  const job = await jobService.setStatus(req.params.id, req.body.status, req.admin.id);
  await audit.record(req, `status_${job.status}`, 'job', job.id, { title: job.title });
  const msg = { current: 'Moved to Current Hiring', upcoming: 'Moved to Upcoming Hiring', draft: 'Job unpublished (draft)', closed: 'Job closed' };
  ok(res, job, msg[job.status] || 'Status updated');
}

async function setActive(req, res) {
  const job = await jobService.setActive(req.params.id, req.body.isActive, req.admin.id);
  await audit.record(req, job.isActive ? 'activate' : 'deactivate', 'job', job.id, { title: job.title });
  ok(res, job, job.isActive ? 'Job activated' : 'Job deactivated (hidden from the website)');
}

async function uploadImage(req, res) {
  const job = await jobService.setImage(req.params.id, req.file, req.admin.id);
  await audit.record(req, 'image', 'job', job.id, { title: job.title });
  ok(res, job, 'Banner image updated');
}

async function removeImage(req, res) {
  const job = await jobService.removeImage(req.params.id, req.admin.id);
  ok(res, job, 'Banner image removed');
}

async function remove(req, res) {
  const job = await jobService.remove(req.params.id, req.admin.id);
  await audit.record(req, 'delete', 'job', job.id, { title: job.title });
  ok(res, null, 'Job deleted');
}

module.exports = { listPublic, hiring, filters, getBySlug, listAdmin, getById, create, update, setStatus, setActive, uploadImage, removeImage, remove };
