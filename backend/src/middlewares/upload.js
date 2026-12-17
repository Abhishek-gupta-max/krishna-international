'use strict';

const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { detectFileType } = require('../utils/fileSignature');

const CV_DIR = path.join(env.uploads.root, 'cvs');
const GALLERY_DIR = path.join(env.uploads.root, 'gallery');
const JOB_IMAGE_DIR = path.join(env.uploads.root, 'jobs');
const PASSPORT_DIR = path.join(env.uploads.root, 'passports');
[CV_DIR, GALLERY_DIR, JOB_IMAGE_DIR, PASSPORT_DIR].forEach((d) => fs.mkdirSync(d, { recursive: true }));

const RULES = {
  cv: {
    dir: CV_DIR,
    maxBytes: env.uploads.maxCvBytes,
    extensions: { '.pdf': 'pdf', '.doc': 'doc', '.docx': 'docx' },
    mimes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/octet-stream',
    ],
    label: 'CV must be a PDF, DOC or DOCX file',
  },
  image: {
    dir: GALLERY_DIR,
    maxBytes: env.uploads.maxImageBytes,
    extensions: { '.jpg': 'jpg', '.jpeg': 'jpg', '.png': 'png', '.webp': 'webp' },
    mimes: ['image/jpeg', 'image/png', 'image/webp'],
    label: 'Image must be a JPG, PNG or WEBP file',
  },
  jobImage: {
    dir: JOB_IMAGE_DIR,
    maxBytes: env.uploads.maxImageBytes,
    extensions: { '.jpg': 'jpg', '.jpeg': 'jpg', '.png': 'png', '.webp': 'webp' },
    mimes: ['image/jpeg', 'image/png', 'image/webp'],
    label: 'Banner image must be a JPG, PNG or WEBP file',
  },
  passport: {
    dir: PASSPORT_DIR,
    maxBytes: env.uploads.maxCvBytes,
    extensions: { '.pdf': 'pdf', '.jpg': 'jpg', '.jpeg': 'jpg', '.png': 'png' },
    mimes: ['application/pdf', 'image/jpeg', 'image/png', 'application/octet-stream'],
    label: 'Passport copy must be a PDF, JPG or PNG file',
  },
};

function buildUploader(kind) {
  const rule = RULES[kind];
  const storage = multer.diskStorage({
    destination: rule.dir,
    // Random server-side name: the original filename never touches the filesystem.
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${Date.now()}-${crypto.randomBytes(12).toString('hex')}${ext}`);
    },
  });

  return multer({
    storage,
    limits: { fileSize: rule.maxBytes, files: 1, fields: 30 },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!rule.extensions[ext] || !rule.mimes.includes(file.mimetype)) {
        return cb(ApiError.unprocessable(rule.label, [{ field: file.fieldname, message: rule.label }]));
      }
      cb(null, true);
    },
  });
}

/**
 * Accept a single file in `field`, then confirm its real type from the file header.
 * Files that fail any check are deleted immediately.
 */
function single(kind, field, { required = false } = {}) {
  const rule = RULES[kind];
  const mw = buildUploader(kind).single(field);

  return (req, res, next) => {
    mw(req, res, async (err) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          const msg =
            err.code === 'LIMIT_FILE_SIZE'
              ? `File is too large. Maximum size is ${Math.round(rule.maxBytes / 1024 / 1024)} MB.`
              : 'File upload failed.';
          return next(ApiError.unprocessable(msg, [{ field, message: msg }]));
        }
        return next(err);
      }
      if (!req.file) {
        return required ? next(ApiError.unprocessable('Please attach a file.', [{ field, message: 'File is required' }])) : next();
      }
      try {
        const detected = await detectFileType(req.file.path);
        const expected = rule.extensions[path.extname(req.file.originalname).toLowerCase()];
        if (detected !== expected) {
          await fsp.unlink(req.file.path).catch(() => {});
          return next(ApiError.unprocessable(rule.label, [{ field, message: 'File content does not match its type.' }]));
        }
        next();
      } catch (e) {
        next(e);
      }
    });
  };
}

/**
 * Accept several optional single files in one multipart request, each with its own rules,
 * e.g. fields([{ kind: 'cv', field: 'cv' }, { kind: 'passport', field: 'passport' }]).
 * Files land in their own folders; every file is checked by its header and removed on any failure.
 */
function fields(specs) {
  const byField = Object.fromEntries(specs.map((s) => [s.field, RULES[s.kind]]));
  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, byField[file.fieldname].dir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${Date.now()}-${crypto.randomBytes(12).toString('hex')}${ext}`);
    },
  });
  const maxBytes = Math.max(...specs.map((s) => RULES[s.kind].maxBytes));
  const mw = multer({
    storage,
    limits: { fileSize: maxBytes, files: specs.length, fields: 40 },
    fileFilter: (req, file, cb) => {
      const rule = byField[file.fieldname];
      if (!rule) return cb(ApiError.unprocessable('Unexpected file.', [{ field: file.fieldname, message: 'Unexpected file' }]));
      const ext = path.extname(file.originalname).toLowerCase();
      if (!rule.extensions[ext] || !rule.mimes.includes(file.mimetype)) {
        return cb(ApiError.unprocessable(rule.label, [{ field: file.fieldname, message: rule.label }]));
      }
      cb(null, true);
    },
  }).fields(specs.map((s) => ({ name: s.field, maxCount: 1 })));

  const cleanup = async (req) => {
    for (const list of Object.values(req.files || {})) for (const f of list) await fsp.unlink(f.path).catch(() => {});
  };

  return (req, res, next) => {
    mw(req, res, async (err) => {
      if (err) {
        await cleanup(req);
        if (err instanceof multer.MulterError) {
          const msg =
            err.code === 'LIMIT_FILE_SIZE'
              ? `File is too large. Maximum size is ${Math.round(maxBytes / 1024 / 1024)} MB.`
              : 'File upload failed.';
          return next(ApiError.unprocessable(msg, [{ field: err.field || 'file', message: msg }]));
        }
        return next(err);
      }
      try {
        for (const [field, list] of Object.entries(req.files || {})) {
          const rule = byField[field];
          const f = list[0];
          if (f.size > rule.maxBytes) {
            await cleanup(req);
            const msg = `File is too large. Maximum size is ${Math.round(rule.maxBytes / 1024 / 1024)} MB.`;
            return next(ApiError.unprocessable(msg, [{ field, message: msg }]));
          }
          const detected = await detectFileType(f.path);
          if (detected !== rule.extensions[path.extname(f.originalname).toLowerCase()]) {
            await cleanup(req);
            return next(ApiError.unprocessable(rule.label, [{ field, message: 'File content does not match its type.' }]));
          }
        }
        next();
      } catch (e) {
        await cleanup(req);
        next(e);
      }
    });
  };
}

/** Remove an uploaded file when a later step fails. */
async function discard(file) {
  if (file?.path) await fsp.unlink(file.path).catch(() => {});
}

module.exports = { single, fields, discard, CV_DIR, GALLERY_DIR, JOB_IMAGE_DIR, PASSPORT_DIR };
