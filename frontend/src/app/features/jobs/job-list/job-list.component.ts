import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';
import { PageMeta } from '../../../core/models/api.models';
import { Job, JobFilters } from '../../../core/models/domain.models';
import { PublicApiService } from '../../../core/services/public-api.service';
import { SettingsService } from '../../../core/services/settings.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { JobCardComponent } from '../../../shared/components/job-card/job-card.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';

@Component({
  selector: 'app-job-list',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, PageHeaderComponent, JobCardComponent, PaginationComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './job-list.component.html',
  styleUrl: './job-list.component.scss',
})
export class JobListComponent implements OnInit {
  private readonly api = inject(PublicApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly site = inject(SettingsService);

  protected readonly search = new FormControl('', { nonNullable: true });
  protected readonly country = new FormControl('', { nonNullable: true });
  protected readonly category = new FormControl('', { nonNullable: true });
  protected readonly experience = new FormControl('', { nonNullable: true });
  protected readonly status = new FormControl('', { nonNullable: true });
  protected readonly experienceOptions = [
    { value: '0', label: 'Fresher (no experience)' },
    { value: '1', label: '1 year' },
    { value: '2', label: '2 years' },
    { value: '3', label: '3 years' },
    { value: '5', label: '5 years' },
    { value: '10', label: '10+ years' },
  ];

  protected readonly jobs = signal<Job[]>([]);
  protected readonly meta = signal<PageMeta | null>(null);
  protected readonly filters = signal<JobFilters>({ countries: [], categories: [], industries: [] });
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);

  ngOnInit(): void {
    this.api
      .jobFilters()
      .pipe(catchError(() => of({ countries: [], categories: [], industries: [] } as JobFilters)))
      .subscribe((f) => this.filters.set(f));

    // URL query params are the single source of truth, so filtered results are shareable.
    this.route.queryParamMap
      .pipe(
        map((p) => ({
          search: p.get('search') ?? '',
          country: p.get('country') ?? '',
          category: p.get('category') ?? '',
          experience: p.get('experience') ?? '',
          status: (p.get('status') ?? '') as 'current' | 'upcoming' | '',
          page: Math.max(1, Number(p.get('page')) || 1),
        })),
        tap((q) => {
          this.search.setValue(q.search, { emitEvent: false });
          this.country.setValue(q.country, { emitEvent: false });
          this.category.setValue(q.category, { emitEvent: false });
          this.experience.setValue(q.experience, { emitEvent: false });
          this.status.setValue(q.status, { emitEvent: false });
          this.loading.set(true);
          this.failed.set(false);
        }),
        switchMap((q) =>
          this.api.jobs({ ...q, experience: q.experience === '' ? '' : Number(q.experience), limit: 12 }).pipe(
            catchError(() => {
              this.failed.set(true);
              return of({ items: [] as Job[], meta: null });
            })
          )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((res) => {
        this.jobs.set(res.items);
        this.meta.set(res.meta);
        this.loading.set(false);
      });

    this.search.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((search) => this.navigate({ search }));
    this.country.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((country) => this.navigate({ country }));
    this.category.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((category) => this.navigate({ category }));
    this.experience.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((experience) => this.navigate({ experience }));
    this.status.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((status) => this.navigate({ status }));
  }

  protected get hasFilters(): boolean {
    return !!(this.search.value || this.country.value || this.category.value || this.experience.value || this.status.value);
  }

  protected clear(): void {
    this.router.navigate([], { queryParams: {} });
  }

  protected goToPage(page: number): void {
    this.navigate({ page }, false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private navigate(params: Record<string, string | number>, resetPage = true): void {
    const queryParams: Record<string, string | number | null> = { ...params };
    for (const k of Object.keys(queryParams)) if (queryParams[k] === '') queryParams[k] = null;
    if (resetPage) queryParams['page'] = null;
    this.router.navigate([], { queryParams, queryParamsHandling: 'merge' });
  }
}
