import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Job } from '../../../core/models/domain.models';
import { mediaUrl } from '../../../core/services/api.utils';
import { IconComponent } from '../icon/icon.component';

/** Salary with its currency, e.g. "AED 1,800 – 2,200". */
export function salaryText(j: Pick<Job, 'salary' | 'currency'>): string | null {
  if (!j.salary) return null;
  return j.currency && !j.salary.toUpperCase().includes(j.currency.toUpperCase()) ? `${j.currency} ${j.salary}` : j.salary;
}

@Component({
  selector: 'app-job-card',
  standalone: true,
  imports: [RouterLink, IconComponent, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let j = job();
    <article class="job card" [class.job--upcoming]="upcoming()">
      @if (image(); as img) {
        <div class="job__img"><img [src]="img" alt="" loading="lazy" /></div>
      }
      <div class="job__body">
        <div class="job__top">
          <span class="status" [class.status--upcoming]="upcoming()">
            <span class="status__dot" aria-hidden="true"></span>{{ upcoming() ? 'Upcoming Hiring' : 'Current Hiring' }}
          </span>
          @if (j.isFeatured) {
            <span class="tag tag--gold">Featured</span>
          }
        </div>
        <h3 class="job__title">
          <a [routerLink]="['/jobs', j.slug]">{{ j.title }}</a>
        </h3>
        <p class="job__place"><app-icon name="globe" [size]="16" />{{ j.city ? j.city + ', ' : '' }}{{ j.country }}</p>

        <dl class="job__facts">
          @if (salary(); as s) {
            <div class="job__fact job__fact--salary"><dt>{{ upcoming() ? 'Expected salary' : 'Salary' }}</dt><dd>{{ s }}</dd></div>
          }
          @if (j.vacancies) {
            <div class="job__fact"><dt>Vacancies</dt><dd>{{ j.vacancies }}</dd></div>
          }
          <div class="job__fact"><dt>Experience</dt><dd>{{ j.experience }}</dd></div>
          @if (j.qualification) {
            <div class="job__fact"><dt>Qualification</dt><dd>{{ j.qualification }}</dd></div>
          }
        </dl>

        <p class="job__date">
          @if (upcoming()) {
            <app-icon name="calendar" [size]="14" />
            {{ j.expectedHiringDate ? 'Expected hiring: ' + (j.expectedHiringDate | date: 'd MMM y') : 'Hiring date to be announced' }}
          } @else if (j.applicationDeadline) {
            <app-icon name="clock" [size]="14" /> Apply by {{ j.applicationDeadline | date: 'd MMM y' }}
          } @else {
            <app-icon name="clock" [size]="14" /> Applications open
          }
        </p>

        <div class="job__actions">
          <a [routerLink]="['/jobs', j.slug]" class="btn btn--outline btn--sm" [attr.aria-label]="'View details: ' + j.title">View details</a>
          @if (upcoming()) {
            <a routerLink="/candidates" [queryParams]="{ interest: j.title }" class="btn btn--gold btn--sm" [attr.aria-label]="'Register interest: ' + j.title">Register interest</a>
          } @else {
            <a [routerLink]="['/jobs', j.slug]" fragment="apply" class="btn btn--sm" [attr.aria-label]="'Apply now: ' + j.title">Apply now</a>
          }
        </div>
      </div>
    </article>
  `,
  styles: `
    :host { display: block; }
    .job { display: flex; flex-direction: column; height: 100%; overflow: hidden; }
    .job__img { aspect-ratio: 16 / 7; overflow: hidden; background: var(--grey-100); }
    .job__img img { width: 100%; height: 100%; object-fit: cover; transition: transform 700ms var(--ease); }
    .job:hover .job__img img { transform: scale(1.05); }
    .job__body { display: flex; flex: 1; flex-direction: column; padding: var(--sp-5); }
    .job__top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2); margin-bottom: var(--sp-3); }
    .status {
      display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: var(--radius-pill);
      background: var(--teal-100); color: var(--teal-600); font-size: .6875rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase;
    }
    .status__dot { width: 7px; height: 7px; border-radius: 50%; background: var(--teal-500); box-shadow: 0 0 0 3px rgba(21, 155, 145, .2); }
    .status--upcoming { background: var(--gold-100); color: var(--gold-600); }
    .status--upcoming .status__dot { background: var(--gold-500); box-shadow: 0 0 0 3px rgba(245, 185, 0, .25); }
    .job__title { margin-bottom: 4px; font-size: 1.125rem; line-height: 1.35; }
    .job__title a { color: var(--navy-900); text-decoration: none; }
    .job__title a:hover { color: var(--teal-600); }
    .job__place { display: flex; align-items: center; gap: 6px; margin: 0 0 var(--sp-4); font-size: var(--fs-sm); color: var(--grey-600); }
    .job__place app-icon { color: var(--teal-500); }
    .job__facts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 14px; margin: 0 0 var(--sp-4); padding: 12px; border-radius: var(--radius); background: var(--grey-50); }
    .job__fact { min-width: 0; }
    .job__fact--salary { grid-column: 1 / -1; }
    .job__fact dt { font-size: .6875rem; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--grey-500); }
    .job__fact dd { margin: 1px 0 0; font-size: var(--fs-sm); font-weight: 600; color: var(--navy-900); overflow-wrap: anywhere; }
    .job__fact--salary dd { font-size: var(--fs-md); color: var(--teal-600); }
    .job--upcoming .job__fact--salary dd { color: var(--gold-600); }
    .job__date { display: flex; align-items: center; gap: 6px; margin: 0 0 var(--sp-4); font-size: var(--fs-xs); color: var(--grey-600); }
    .job__actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: auto; }
  `,
})
export class JobCardComponent {
  readonly job = input.required<Job>();
  protected readonly upcoming = computed(() => this.job().hiringStatus === 'upcoming');
  protected readonly salary = computed(() => salaryText(this.job()));
  protected readonly image = computed(() => (this.job().imageUrl ? mediaUrl(this.job().imageUrl!) : null));
}
