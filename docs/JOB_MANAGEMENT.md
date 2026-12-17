# Job management, hiring popups & admin password reset

This page covers the job-management upgrade: Current and Upcoming Hiring, per-job eligibility criteria, the two hiring popups, the richer application form, and admin "Forgot password".

## Upgrading an existing installation

1. **Back up the database.**
2. Run the migrations from the project root: `npm run migrate`. This applies `backend/database/migrations/006_job_management_v2.sql`.
   - **Jobs:** existing jobs are converted. Published becomes Current Hiring; draft and closed stay as they were.
   - **Applications:** existing applications are converted. New becomes Pending, Reviewed becomes Under Review, Hired becomes Selected. Shortlisted and Rejected stay the same.
   - **New tables:** `job_eligibility` and `admin_password_resets`.
3. Install the backend dependencies (`npm install` in `backend/`). `nodemailer` was added for password-reset emails.
4. Add the new environment variables (see below) and restart the API.

`backend/database/schema.sql` is a reference snapshot of the original schema; the migrations are the source of truth.

## New environment variables (backend)

| Variable | Purpose |
| --- | --- |
| `APP_URL` | The public website address, used in password-reset links, e.g. `https://www.example.com`. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | The outgoing mail server used for reset emails. You can use the mail provider of your domain or Gmail with an app password. |
| `PASSWORD_RESET_MINUTES` | How long a reset link is valid. The default is 30. |

If `SMTP_HOST` is empty, reset emails are not sent. In development the reset link is written to the API log instead, so the flow can still be tested.

## Admin panel

| Where | What |
| --- | --- |
| `/admin/login` | Sign in. It has a **Forgot password?** link. |
| `/admin/forgot-password` | Request a reset link by email. The response is always the same, so nobody can find out which emails are admin accounts. |
| `/admin/reset-password?token=…` | Choose a new password. The link works once, and resetting signs the admin out on every device. |
| `/admin/dashboard` | Shows total jobs, Current Hiring, Upcoming Hiring, closed jobs, total and pending applications, and recent job postings. |
| `/admin/jobs` | Change a job's status inline, activate or deactivate it, edit it, view it on the website, or delete it. |
| `/admin/jobs/new`, `/admin/jobs/:id/edit` | The full job form, with all fields, the eligibility editor and the banner image. |
| `/admin/applications` | Applications, with the statuses Pending, Under Review, Shortlisted, Selected and Rejected, plus CV and passport downloads. |

### Job statuses

| Status | On the website |
| --- | --- |
| **Current Hiring** | Listed, accepts applications, and is shown in popup 1. It disappears after the application deadline. |
| **Upcoming Hiring** | Listed with "Register interest", and is shown in popup 2. |
| **Draft** | Hidden. |
| **Closed** | Hidden. |

**Active / Inactive** hides a job without changing its status.

**Schedule:** for an Upcoming job, tick "move to Current Hiring automatically on the expected hiring date". On that date it becomes Current Hiring without anyone having to change it.

### Eligibility criteria

Each job has its own list of criteria, each with a label and a requirement (for example "Age" and "21–40 years"). They are stored in the `job_eligibility` table and shown as a checklist on the job page. Quick-add buttons suggest common criteria, but nothing is hard-coded.

## Hiring popups

The popups are in `frontend/src/app/shared/components/hiring-popups/`.

1. When a visitor opens the site, after the page loader finishes, **Current Hiring** appears.
2. When it is closed (X, the Close button, Esc or a click on the background), **Upcoming Hiring** appears 500 ms later.
3. If there are no current jobs, only Upcoming Hiring is shown. If there are no upcoming jobs, only Current Hiring is shown. If there are neither, nothing is shown.
4. Clicking View details, Apply now or Register interest ends the sequence and opens that page.

How often the popups appear is set by `POPUP_FREQUENCY` in `hiring-popups.component.ts`:

- `'session'` (the default) shows them once per browser session.
- `'always'` shows them on every full page load, which is useful while testing.

The data comes from `GET /api/jobs/hiring`, so changes in the admin panel show on the next visit.

## API additions

| Method & path | Notes |
| --- | --- |
| `GET /api/jobs?status=current\|upcoming&country=&category=&experience=` | `experience` is the visitor's years; it returns jobs whose minimum experience is at most that. |
| `GET /api/jobs/hiring` | Returns `{ current: Job[], upcoming: Job[] }` (up to 6 each), used for the popups and the home page. |
| `GET /api/jobs/:slug` | Now includes all the new fields and `eligibility: [{ label, value }]`. |
| `POST /api/applications` | Multipart. It accepts the new fields `whatsapp`, `dateOfBirth`, `gender` and `currentCountry`, plus the files `cv` and `passport` (PDF, JPG or PNG, up to 5 MB, checked by file content). A passport is required when the job says so. Only Current Hiring jobs accept applications. |
| `POST /api/auth/forgot-password` `{ email }` | Rate-limited. |
| `POST /api/auth/reset-password` `{ token, newPassword }` | Rate-limited. |
| `PATCH /api/admin/jobs/:id/status` `{ status }` | `status` is `draft`, `current`, `upcoming` or `closed`. |
| `PATCH /api/admin/jobs/:id/active` `{ isActive }` | Activate or deactivate a job. |
| `POST /api/admin/jobs/:id/image` | Multipart `image`. It is re-encoded to WebP and served from `/uploads/jobs/…`. |
| `DELETE /api/admin/jobs/:id/image` | Removes the banner image. |
| `GET /api/admin/applications/:id/passport` | Authenticated download. Passports are never served publicly. |

## Hosting note

Uploaded banners (`backend/src/uploads/jobs`), CVs (`uploads/cvs`) and passports (`uploads/passports`) are stored on the API server's disk. Keep that folder on persistent storage and include it in backups. If the frontend proxies `/uploads/...` to the API (see `frontend/vercel.json`), add `/uploads/jobs/:path*` alongside the existing gallery rule.
