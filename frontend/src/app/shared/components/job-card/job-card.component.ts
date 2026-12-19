import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { flagFor } from '../../../core/models/countries';
import { Job } from '../../../core/models/domain.models';
import { EMPLOYMENT_TYPE_LABELS } from '../../../core/models/reference-data';
import { mediaUrl } from '../../../core/services/api.utils';
import { TiltDirective } from '../../directives/tilt.directive';
import { IconComponent } from '../icon/icon.component';

/** Salary with its currency, e.g. "AED 1,800 – 2,200". */
export function salaryText(j: Pick<Job, 'salary' | 'currency'>): string | null {
  if (!j.salary) return null;
  return j.currency && !j.salary.toUpperCase().includes(j.currency.toUpperCase()) ? `${j.currency} ${j.salary}` : j.salary;
}

/** Premium job listing card. All values come from the job record — nothing is filled in when missing. */
@Component({
  selector: 'app-job-card',
  standalone: true,
  imports: [RouterLink, IconComponent, DatePipe, TiltDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let j = job();
    <article class="job" [class.job--upcoming]="upcoming()" appTilt="3">
      <header class="job__top">
        <span class="job__place">
          <span class="job__flag">
            @if (flag(); as f) {
              <img [src]="f" alt="" width="32" height="22" loading="lazy" />
            } @else {
              <app-icon name="globe" [size]="16" />
            }
          </span>
          <span class="job__country">{{ j.city ? j.city + ', ' : '' }}{{ j.country }}</span>
        </span>
        <span class="status" [class.status--upcoming]="upcoming()">
          <span class="status__dot" aria-hidden="true"></span>{{ upcoming() ? 'Upcoming' : 'Hiring now' }}
        </span>
      </header>

      @if (image(); as img) {
        <div class="job__img"><img [src]="img" alt="" loading="lazy" width="800" height="350" /></div>
      }

      <div class="job__body">
        <h3 class="job__title"><a [routerLink]="['/jobs', j.slug]">{{ j.title }}</a></h3>
        @if (j.employerName) {
          <p class="job__employer">{{ j.employerName }}</p>
        }

        @if (salary(); as s) {
          <p class="job__salary">
            <span>{{ upcoming() ? 'Expected salary' : 'Salary' }}</span>
            <strong>{{ s }}</strong>
          </p>
        }

        <ul class="job__chips">
          <li><app-icon name="briefcase" [size]="14" />{{ j.experience }}</li>
          <li><app-icon name="file-check" [size]="14" />{{ jobType() }}</li>
          @if (j.vacancies) {
            <li><app-icon name="users" [size]="14" />{{ j.vacancies }} {{ j.vacancies === 1 ? 'vacancy' : 'vacancies' }}</li>
          }
          @if (j.qualification) {
            <li><app-icon name="award" [size]="14" />{{ j.qualification }}</li>
          }
        </ul>

        <p class="job__date">
          @if (upcoming()) {
            <app-icon name="calendar" [size]="14" />
            {{ j.expectedHiringDate ? 'Expected hiring ' + (j.expectedHiringDate | date: 'd MMM y') : 'Hiring date to be announced' }}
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
            <a [routerLink]="['/jobs', j.slug]" fragment="apply" class="btn btn--sm job__apply" [attr.aria-label]="'Apply now: ' + j.title">Apply now <app-icon name="arrow" [size]="14" /></a>
          }
        </div>
      </div>
    </article>
  `,
  styles: `
    :host { display: block; height: 100%; }
    .job {
      position: relative; display: flex; flex-direction: column; height: 100%; overflow: hidden;
      border: 1px solid var(--grey-100); border-radius: var(--radius-lg); background: #fff; box-shadow: var(--shadow-sm);
      transition: box-shadow var(--dur-slow) var(--ease), border-color var(--dur) var(--ease);
    }
    .job::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 3px; background: linear-gradient(90deg, var(--teal-500), var(--gold-500)); opacity: .9; }
    .job--upcoming::before { background: linear-gradient(90deg, var(--gold-500), var(--gold-300)); }
    .job:hover { box-shadow: 0 26px 50px -26px rgba(9, 43, 92, .45); border-color: var(--grey-200); }

    .job__top { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 16px 18px 0; }
    .job__place { display: inline-flex; align-items: center; gap: 8px; min-width: 0; }
    .job__flag {
      display: inline-flex; flex: none; align-items: center; justify-content: center; width: 32px; height: 22px; overflow: hidden;
      border-radius: 5px; background: var(--navy-50); color: var(--teal-600); box-shadow: 0 0 0 1px rgba(9, 43, 92, .1);
    }
    .job__flag img { width: 100%; height: 100%; object-fit: cover; }
    .job__country { overflow: hidden; font-size: var(--fs-sm); font-weight: 600; color: var(--grey-800); text-overflow: ellipsis; white-space: nowrap; }

    .status {
      display: inline-flex; flex: none; align-items: center; gap: 6px; padding: 3px 10px; border-radius: var(--radius-pill);
      background: var(--teal-100); color: var(--teal-600); font-size: .6875rem; font-weight: 700; letter-spacing: .05em; text-transform: uppercase;
    }
    .status__dot { width: 7px; height: 7px; border-radius: 50%; background: var(--teal-500); box-shadow: 0 0 0 3px rgba(21, 155, 145, .2); }
    .status--upcoming { background: var(--gold-100); color: var(--gold-600); }
    .status--upcoming .status__dot { background: var(--gold-500); box-shadow: 0 0 0 3px rgba(245, 185, 0, .25); }

    .job__img { margin: 14px 18px 0; aspect-ratio: 16 / 7; overflow: hidden; border-radius: var(--radius); background: var(--grey-100); }
    .job__img img { width: 100%; height: 100%; object-fit: cover; transition: transform 800ms var(--ease); }
    .job:hover .job__img img { transform: scale(1.06); }

    .job__body { display: flex; flex: 1; flex-direction: column; padding: 14px 18px 18px; }
    .job__title { margin: 0 0 2px; font-size: 1.1875rem; line-height: 1.3; letter-spacing: -.01em; }
    .job__title a { color: var(--navy-900); text-decoration: none; }
    .job__title a:hover { color: var(--teal-600); }
    .job__employer { margin: 0; font-size: var(--fs-sm); color: var(--grey-500); }

    .job__salary {
      display: flex; flex-direction: column; margin: 14px 0 0; padding: 12px 14px; border-radius: var(--radius);
      background: linear-gradient(135deg, var(--navy-900), #0f4a85); color: rgba(255, 255, 255, .75);
    }
    .job__salary span { font-size: .6875rem; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; }
    .job__salary strong { font-size: 1.125rem; color: #fff; letter-spacing: -.01em; }
    .job--upcoming .job__salary { background: linear-gradient(135deg, #f5b900, #ffd666); color: rgba(9, 43, 92, .75); }
    .job--upcoming .job__salary strong { color: var(--navy-950); }

    .job__chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 14px 0 0; padding: 0; list-style: none; }
    .job__chips li {
      display: inline-flex; align-items: center; gap: 5px; max-width: 100%; padding: 5px 10px; border: 1px solid var(--grey-100);
      border-radius: var(--radius-pill); background: var(--grey-50); font-size: var(--fs-xs); font-weight: 600; color: var(--grey-800);
    }
    .job__chips app-icon { color: var(--teal-500); }

    .job__date { display: flex; align-items: center; gap: 6px; margin: 14px 0; font-size: var(--fs-xs); color: var(--grey-600); }
    .job__actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: auto; }
    .job__apply app-icon { transition: transform var(--dur) var(--ease); }
    .job__apply:hover app-icon { transform: translateX(3px); }
  `,
})
export class JobCardComponent {
  readonly job = input.required<Job>();
  protected readonly upcoming = computed(() => this.job().hiringStatus === 'upcoming');
  protected readonly salary = computed(() => salaryText(this.job()));
  protected readonly image = computed(() => (this.job().imageUrl ? mediaUrl(this.job().imageUrl!) : null));
  protected readonly flag = computed(() => flagFor(this.job().country));
  protected readonly jobType = computed(() => EMPLOYMENT_TYPE_LABELS[this.job().employmentType] ?? this.job().employmentType);
}
