-- Job management v2: hiring statuses (current / upcoming), full job details, per-job eligibility
-- criteria, richer applications (WhatsApp, DOB, gender, current country, passport upload),
-- new application statuses, and admin password-reset tokens.
-- Existing data is converted, not lost: published -> current, new -> pending,
-- reviewed -> under_review, hired -> selected.

-- ---------- Jobs: status ----------
ALTER TABLE jobs MODIFY status ENUM('draft', 'published', 'closed', 'current', 'upcoming') NOT NULL DEFAULT 'draft';
UPDATE jobs SET status = 'current' WHERE status = 'published';
ALTER TABLE jobs MODIFY status ENUM('draft', 'current', 'upcoming', 'closed') NOT NULL DEFAULT 'draft';

-- ---------- Jobs: details ----------
ALTER TABLE jobs
  ADD COLUMN employer_name       VARCHAR(150) NULL AFTER title,
  ADD COLUMN category            VARCHAR(80)  NULL AFTER industry,
  ADD COLUMN currency            VARCHAR(10)  NULL AFTER salary,
  ADD COLUMN experience_min      TINYINT UNSIGNED NULL AFTER experience,
  ADD COLUMN qualification       VARCHAR(150) NULL AFTER experience_min,
  ADD COLUMN skills              TEXT NULL AFTER qualification,
  ADD COLUMN age_criteria        VARCHAR(80)  NULL AFTER skills,
  ADD COLUMN gender_criteria     ENUM('any', 'male', 'female') NULL AFTER age_criteria,
  ADD COLUMN languages           VARCHAR(200) NULL AFTER gender_criteria,
  ADD COLUMN documents           TEXT NULL AFTER languages,
  ADD COLUMN passport_required   TINYINT(1) NOT NULL DEFAULT 0 AFTER documents,
  ADD COLUMN accommodation       VARCHAR(255) NULL AFTER benefits,
  ADD COLUMN food                VARCHAR(255) NULL AFTER accommodation,
  ADD COLUMN working_hours       VARCHAR(120) NULL AFTER food,
  ADD COLUMN contract_duration   VARCHAR(120) NULL AFTER working_hours,
  ADD COLUMN job_start_date      DATE NULL AFTER application_deadline,
  ADD COLUMN job_end_date        DATE NULL AFTER job_start_date,
  ADD COLUMN expected_hiring_date DATE NULL AFTER job_end_date,
  ADD COLUMN auto_open           TINYINT(1) NOT NULL DEFAULT 0 AFTER expected_hiring_date,
  ADD COLUMN image_path          VARCHAR(255) NULL AFTER auto_open,
  ADD COLUMN instructions        TEXT NULL AFTER image_path,
  ADD COLUMN is_active           TINYINT(1) NOT NULL DEFAULT 1 AFTER status,
  ADD KEY idx_jobs_hiring (status, is_active, deleted_at),
  ADD KEY idx_jobs_category (category);

-- ---------- Eligibility criteria (one row per criterion, editable per job) ----------
CREATE TABLE job_eligibility (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  job_id      INT UNSIGNED NOT NULL,
  label       VARCHAR(120) NOT NULL,
  value       VARCHAR(500) NOT NULL,
  sort_order  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_job_eligibility_job (job_id, sort_order),
  CONSTRAINT fk_job_eligibility_job FOREIGN KEY (job_id) REFERENCES jobs (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Candidates: extra application fields ----------
ALTER TABLE candidates
  ADD COLUMN whatsapp               VARCHAR(20)  NULL AFTER mobile,
  ADD COLUMN date_of_birth          DATE NULL AFTER email,
  ADD COLUMN gender                 ENUM('male', 'female', 'other') NULL AFTER date_of_birth,
  ADD COLUMN current_country        VARCHAR(80)  NULL AFTER current_location,
  ADD COLUMN passport_path          VARCHAR(255) NULL AFTER cv_size,
  ADD COLUMN passport_original_name VARCHAR(255) NULL AFTER passport_path,
  ADD COLUMN passport_mime          VARCHAR(120) NULL AFTER passport_original_name,
  ADD COLUMN passport_size          INT UNSIGNED NULL AFTER passport_mime;

-- ---------- Applications: new statuses ----------
ALTER TABLE applications MODIFY status
  ENUM('new', 'reviewed', 'shortlisted', 'rejected', 'hired', 'pending', 'under_review', 'selected') NOT NULL DEFAULT 'pending';
UPDATE applications SET status = 'pending' WHERE status = 'new';
UPDATE applications SET status = 'under_review' WHERE status = 'reviewed';
UPDATE applications SET status = 'selected' WHERE status = 'hired';
ALTER TABLE applications MODIFY status
  ENUM('pending', 'under_review', 'shortlisted', 'selected', 'rejected') NOT NULL DEFAULT 'pending';

-- ---------- Admin password reset ----------
CREATE TABLE admin_password_resets (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  admin_id    INT UNSIGNED NOT NULL,
  token_hash  CHAR(64) NOT NULL,
  expires_at  DATETIME NOT NULL,
  used_at     DATETIME NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_admin_password_resets_token (token_hash),
  KEY idx_admin_password_resets_admin (admin_id),
  CONSTRAINT fk_admin_password_resets_admin FOREIGN KEY (admin_id) REFERENCES admins (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
