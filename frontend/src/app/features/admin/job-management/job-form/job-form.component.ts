import { ChangeDetectionStrategy, Component, ElementRef, inject, input, OnInit, signal } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize, Observable, of, switchMap } from 'rxjs';
import { AppError } from '../../../../core/models/api.models';
import { EligibilityCriterion, Job, JobStatus } from '../../../../core/models/domain.models';
import { DESTINATION_COUNTRIES, INDUSTRIES, JOB_CATEGORIES, QUALIFICATIONS } from '../../../../core/models/reference-data';
import { AdminApiService, JobInput } from '../../../../core/services/admin-api.service';
import { mediaUrl } from '../../../../core/services/api.utils';
import { applyServerErrors, focusFirstInvalid } from '../../../../core/services/form-utils';
import { ToastService } from '../../../../core/services/toast.service';
import { FieldErrorComponent } from '../../../../shared/components/field-error/field-error.component';
import { IconComponent } from '../../../../shared/components/icon/icon.component';

/** Quick-add suggestions for the eligibility editor. Admin can change or add any criterion. */
const ELIGIBILITY_PRESETS = [
  'Minimum qualification',
  'Minimum experience',
  'Age',
  'Technical skills',
  'Language',
  'Passport validity',
  'Medical fitness',
  'Certificates & documents',
  'Country-specific requirement',
];

const CURRENCIES = ['AED', 'SAR', 'QAR', 'KWD', 'OMR', 'BHD', 'MYR', 'SGD', 'JOD', 'EUR', 'PLN', 'RON', 'JPY', 'USD', 'INR'];
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;

@Component({
  selector: 'app-job-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, FieldErrorComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './job-form.component.html',
  styles: `
    .status-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
    .status-card {
      position: relative; display: flex; flex-direction: column; gap: 2px; padding: 12px 14px; border: 1.5px solid var(--grey-200);
      border-radius: var(--radius); background: #fff; cursor: pointer; transition: border-color var(--dur) var(--ease), background-color var(--dur) var(--ease);
    }
    .status-card input { position: absolute; opacity: 0; pointer-events: none; }
    .status-card strong { font-size: var(--fs-sm); color: var(--navy-900); }
    .status-card span { font-size: var(--fs-xs); color: var(--grey-500); }
    .status-card:has(input:checked) { border-color: var(--navy-900); background: var(--navy-50); box-shadow: inset 0 0 0 1px var(--navy-900); }
    .status-card:has(input:focus-visible) { box-shadow: var(--focus-ring); }
    .status-card--current:has(input:checked) { border-color: var(--teal-500); background: var(--teal-100); box-shadow: inset 0 0 0 1px var(--teal-500); }
    .status-card--upcoming:has(input:checked) { border-color: var(--gold-500); background: var(--gold-100); box-shadow: inset 0 0 0 1px var(--gold-500); }
    .elig { display: grid; gap: 8px; }
    .elig__row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) auto; gap: 8px; align-items: start; }
    @media (max-width: 639.98px) { .elig__row { grid-template-columns: 1fr auto; } .elig__row .elig__value { grid-column: 1 / -1; grid-row: 2; } }
    .presets { display: flex; flex-wrap: wrap; gap: 6px; }
    .presets button {
      padding: 5px 10px; border: 1px dashed var(--grey-300); border-radius: var(--radius-pill); background: #fff;
      font: 500 .75rem/1.4 var(--font-sans); color: var(--grey-800); cursor: pointer;
    }
    .presets button:hover { border-color: var(--teal-500); color: var(--teal-600); }
    .banner { display: grid; gap: 10px; }
    .banner img { width: 100%; max-width: 520px; aspect-ratio: 16 / 7; object-fit: cover; border-radius: var(--radius); border: 1px solid var(--grey-200); }
    .note { margin: 0; font-size: var(--fs-xs); color: var(--grey-500); }
  `,
})
export class JobFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);

  /** Route param (absent when creating). */
  readonly id = input<string>();

  protected readonly countries = DESTINATION_COUNTRIES.filter((c) => c !== 'Other');
  protected readonly industries = INDUSTRIES;
  protected readonly categories = JOB_CATEGORIES.filter((c) => c !== 'Other');
  protected readonly qualifications = QUALIFICATIONS.filter((q) => q !== 'Other');
  protected readonly currencies = CURRENCIES;
  protected readonly presets = ELIGIBILITY_PRESETS;

  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly savedStatus = signal<JobStatus | null>(null);
  protected readonly slug = signal<string | null>(null);
  protected readonly imageUrl = signal<string | null>(null);
  protected readonly imageFile = signal<File | null>(null);
  protected readonly imagePreview = signal<string | null>(null);
  protected readonly imageError = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    // Status & visibility
    status: ['current' as JobStatus, Validators.required],
    isActive: [true],
    isFeatured: [false],
    expectedHiringDate: [''],
    autoOpen: [false],
    // Position
    title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(150)]],
    employerName: ['', Validators.maxLength(150)],
    country: ['', [Validators.required, Validators.maxLength(80)]],
    city: ['', Validators.maxLength(80)],
    industry: ['', Validators.required],
    category: ['', Validators.maxLength(80)],
    employmentType: ['contract' as JobInput['employmentType'], Validators.required],
    vacancies: [null as number | null, [Validators.min(1), Validators.max(10000)]],
    // Salary
    salary: ['', Validators.maxLength(120)],
    currency: [''],
    // Requirements
    qualification: ['', Validators.maxLength(150)],
    experience: ['', [Validators.required, Validators.maxLength(80)]],
    experienceMin: [null as number | null, [Validators.min(0), Validators.max(40)]],
    skills: ['', Validators.maxLength(3000)],
    ageCriteria: ['', Validators.maxLength(80)],
    genderCriteria: [''],
    languages: ['', Validators.maxLength(200)],
    documents: ['', Validators.maxLength(3000)],
    passportRequired: [false],
    // Details
    description: ['', [Validators.required, Validators.minLength(20), Validators.maxLength(10000)]],
    requirements: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(10000)]],
    benefits: ['', Validators.maxLength(5000)],
    // Terms
    accommodation: ['', Validators.maxLength(255)],
    food: ['', Validators.maxLength(255)],
    workingHours: ['', Validators.maxLength(120)],
    contractDuration: ['', Validators.maxLength(120)],
    // Dates
    applicationDeadline: [''],
    jobStartDate: [''],
    jobEndDate: [''],
    instructions: ['', Validators.maxLength(5000)],
    eligibility: this.fb.array<FormGroup>([]),
  });

  get eligibility(): FormArray<FormGroup> {
    return this.form.controls.eligibility;
  }

  get isEdit(): boolean {
    return !!this.id();
  }

  protected criterion(label = '', value = ''): FormGroup {
    return this.fb.nonNullable.group({
      label: [label, [Validators.required, Validators.maxLength(120)]],
      value: [value, [Validators.required, Validators.maxLength(500)]],
    });
  }

  protected addCriterion(label = ''): void {
    if (this.eligibility.length >= 25) return;
    this.eligibility.push(this.criterion(label));
    // Focus the value of the new row
    setTimeout(() => {
      const inputs = (this.host.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('.elig__value');
      inputs[inputs.length - 1]?.focus();
    });
  }

  protected removeCriterion(i: number): void {
    this.eligibility.removeAt(i);
    this.eligibility.markAsDirty();
  }

  ngOnInit(): void {
    const id = Number(this.id());
    if (!id) {
      // Sensible starting criteria for a new job
      ['Minimum qualification', 'Minimum experience', 'Passport validity'].forEach((l) => this.eligibility.push(this.criterion(l)));
      return;
    }
    this.loading.set(true);
    this.api.job(id).subscribe({
      next: (job) => {
        this.patch(job);
        this.loading.set(false);
      },
      error: (e: AppError) => {
        this.loading.set(false);
        this.error.set(e.message);
      },
    });
  }

  private patch(job: Job): void {
    const d = (v: string | null) => (v ? String(v).slice(0, 10) : '');
    this.form.patchValue({
      status: job.status ?? 'draft',
      isActive: job.isActive ?? true,
      isFeatured: job.isFeatured,
      expectedHiringDate: d(job.expectedHiringDate),
      autoOpen: job.autoOpen ?? false,
      title: job.title,
      employerName: job.employerName ?? '',
      country: job.country,
      city: job.city ?? '',
      industry: job.industry,
      category: job.category ?? '',
      employmentType: job.employmentType,
      vacancies: job.vacancies,
      salary: job.salary ?? '',
      currency: job.currency ?? '',
      qualification: job.qualification ?? '',
      experience: job.experience,
      experienceMin: job.experienceMin,
      skills: job.skills ?? '',
      ageCriteria: job.ageCriteria ?? '',
      genderCriteria: job.genderCriteria ?? '',
      languages: job.languages ?? '',
      documents: job.documents ?? '',
      passportRequired: job.passportRequired,
      description: job.description,
      requirements: job.requirements,
      benefits: job.benefits ?? '',
      accommodation: job.accommodation ?? '',
      food: job.food ?? '',
      workingHours: job.workingHours ?? '',
      contractDuration: job.contractDuration ?? '',
      applicationDeadline: d(job.applicationDeadline),
      jobStartDate: d(job.jobStartDate),
      jobEndDate: d(job.jobEndDate),
      instructions: job.instructions ?? '',
    });
    this.eligibility.clear();
    (job.eligibility ?? []).forEach((e: EligibilityCriterion) => this.eligibility.push(this.criterion(e.label, e.value)));
    this.savedStatus.set(job.status ?? 'draft');
    this.slug.set(job.slug);
    this.imageUrl.set(job.imageUrl ? mediaUrl(job.imageUrl) : null);
    this.form.markAsPristine();
  }

  // ---------- Banner image ----------
  protected onImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.imageError.set(null);
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      this.imageError.set('Please choose a JPG, PNG or WEBP image.');
      input.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      this.imageError.set('The image is larger than 6 MB. Please choose a smaller file.');
      input.value = '';
      return;
    }
    this.imageFile.set(file);
    const reader = new FileReader();
    reader.onload = () => this.imagePreview.set(String(reader.result));
    reader.readAsDataURL(file);
  }

  protected clearNewImage(input: HTMLInputElement): void {
    input.value = '';
    this.imageFile.set(null);
    this.imagePreview.set(null);
  }

  protected removeSavedImage(): void {
    const id = Number(this.id());
    if (!id) return;
    this.api.removeJobImage(id).subscribe({
      next: () => {
        this.imageUrl.set(null);
        this.toast.success('Banner image removed.');
      },
      error: (e: AppError) => this.toast.error(e.message),
    });
  }

  // ---------- Save ----------
  save(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    const v = this.form.getRawValue();
    const blank = (s: string) => (s && s.trim() ? s.trim() : null);
    const payload = {
      ...v,
      employerName: blank(v.employerName),
      city: blank(v.city),
      category: blank(v.category),
      vacancies: v.vacancies ? Number(v.vacancies) : null,
      salary: blank(v.salary),
      currency: blank(v.currency),
      qualification: blank(v.qualification),
      experienceMin: v.experienceMin === null || (v.experienceMin as unknown) === '' ? null : Number(v.experienceMin),
      skills: blank(v.skills),
      ageCriteria: blank(v.ageCriteria),
      genderCriteria: (v.genderCriteria || null) as JobInput['genderCriteria'],
      languages: blank(v.languages),
      documents: blank(v.documents),
      benefits: blank(v.benefits),
      accommodation: blank(v.accommodation),
      food: blank(v.food),
      workingHours: blank(v.workingHours),
      contractDuration: blank(v.contractDuration),
      applicationDeadline: v.applicationDeadline || null,
      jobStartDate: v.jobStartDate || null,
      jobEndDate: v.jobEndDate || null,
      expectedHiringDate: v.expectedHiringDate || null,
      instructions: blank(v.instructions),
      eligibility: v.eligibility.map((e) => ({ label: String(e['label']).trim(), value: String(e['value']).trim() })).filter((e) => e.label && e.value),
    } as JobInput & { eligibility: EligibilityCriterion[] };

    this.saving.set(true);
    const req = this.isEdit ? this.api.updateJob(Number(this.id()), payload) : this.api.createJob(payload);
    req
      .pipe(
        // Upload the banner (if one was chosen) once the job exists.
        switchMap((job): Observable<Job> => {
          const file = this.imageFile();
          return file ? this.api.uploadJobImage(job.id, file) : of(job);
        }),
        finalize(() => this.saving.set(false))
      )
      .subscribe({
        next: (job) => {
          const where = { current: 'Current Hiring', upcoming: 'Upcoming Hiring', draft: 'Draft', closed: 'Closed' }[job.status ?? 'draft'];
          this.toast.success(`“${job.title}” saved — ${where}${job.isActive === false ? ' (inactive, hidden from the website)' : ''}.`);
          this.router.navigate(['/admin/jobs']);
        },
        error: (e: AppError) => {
          applyServerErrors(this.form, e);
          this.error.set(e.message);
          focusFirstInvalid(this.host.nativeElement);
        },
      });
  }
}
