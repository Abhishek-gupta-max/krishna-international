import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, inject, OnInit, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Job } from '../../../core/models/domain.models';
import { PublicApiService } from '../../../core/services/public-api.service';
import { IconComponent } from '../icon/icon.component';
import { salaryText } from '../job-card/job-card.component';

/**
 * How often the popup sequence is shown.
 *  'session' – once per browser session (sessionStorage), the default
 *  'always'  – on every full page load (useful while testing)
 */
const POPUP_FREQUENCY: 'session' | 'always' = 'session';
const STORAGE_KEY = 'ki-hiring-popups-seen';
/** Delay between closing Current Hiring and opening Upcoming Hiring. */
const NEXT_POPUP_DELAY_MS = 500;
/** Maximum jobs listed in each popup. */
const MAX_JOBS = 4;

type Stage = 'none' | 'current' | 'upcoming';

/**
 * Two hiring popups shown in sequence when a visitor opens the website:
 *   1. CURRENT HIRING  →  (closed)  →  500 ms  →  2. UPCOMING HIRING
 * Content comes from the admin panel (GET /api/jobs/hiring). If a list is empty its popup is skipped;
 * if both are empty nothing is shown.
 */
@Component({
  selector: 'app-hiring-popups',
  standalone: true,
  imports: [DatePipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hiring-popups.component.html',
  styleUrl: './hiring-popups.component.scss',
})
export class HiringPopupsComponent implements OnInit {
  private readonly api = inject(PublicApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  protected readonly stage = signal<Stage>('none');
  protected readonly leaving = signal(false);
  protected readonly current = signal<Job[]>([]);
  protected readonly upcoming = signal<Job[]>([]);
  protected readonly salary = salaryText;

  private timers: ReturnType<typeof setTimeout>[] = [];
  private lastFocus: HTMLElement | null = null;

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      this.timers.forEach(clearTimeout);
      this.unlockScroll();
    });
    if (this.alreadySeen()) return;

    this.api.hiring().subscribe({
      next: (lists) => {
        this.current.set(lists.current.slice(0, MAX_JOBS));
        this.upcoming.set(lists.upcoming.slice(0, MAX_JOBS));
        if (!lists.current.length && !lists.upcoming.length) return; // nothing to show
        this.whenLoaderGone(() => this.open(lists.current.length ? 'current' : 'upcoming'));
      },
      error: () => {
        /* No popups if the API is unavailable */
      },
    });
  }

  // ---------- Sequence ----------
  private open(stage: Exclude<Stage, 'none'>): void {
    this.lastFocus = document.activeElement as HTMLElement | null;
    this.leaving.set(false);
    this.stage.set(stage);
    this.lockScroll();
    this.later(() => this.dialog()?.nativeElement.querySelector<HTMLElement>('[data-autofocus]')?.focus(), 50);
  }

  /** Close via X, Close button, Esc or the overlay. Closing popup 1 leads to popup 2. */
  protected close(): void {
    const was = this.stage();
    if (was === 'none' || this.leaving()) return;
    this.fadeOut(() => {
      if (was === 'current' && this.upcoming().length) {
        this.later(() => this.open('upcoming'), NEXT_POPUP_DELAY_MS);
      } else {
        this.finish();
      }
    });
  }

  /** Clicking a job action (view / apply / register) ends the sequence and goes to that page. */
  protected go(commands: unknown[], extras: { fragment?: string; queryParams?: Record<string, string> } = {}): void {
    this.fadeOut(() => {
      this.finish();
      this.router.navigate(commands, extras);
    });
  }

  private fadeOut(done: () => void): void {
    this.leaving.set(true);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.later(() => {
      this.stage.set('none');
      this.leaving.set(false);
      this.unlockScroll();
      done();
    }, reduced ? 0 : 220);
  }

  private finish(): void {
    this.markSeen();
    this.lastFocus?.focus?.();
  }

  // ---------- Keyboard: Esc closes, Tab stays inside the dialog ----------
  @HostListener('document:keydown', ['$event'])
  protected onKey(e: KeyboardEvent): void {
    if (this.stage() === 'none') return;
    if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
      return;
    }
    if (e.key === 'Tab') {
      const root = this.dialog()?.nativeElement;
      if (!root) return;
      const items = [...root.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  // ---------- Helpers ----------
  /** Wait until the full-page loader (index.html #preloader) has gone, so the popup isn't hidden behind it. */
  private whenLoaderGone(fn: () => void): void {
    const gone = () => {
      const el = document.getElementById('preloader');
      return !el || el.classList.contains('is-hidden');
    };
    const tick = () => (gone() ? this.later(fn, 400) : this.later(tick, 150));
    tick();
  }

  private later(fn: () => void, ms: number): void {
    this.timers.push(setTimeout(fn, ms));
  }

  private alreadySeen(): boolean {
    if (POPUP_FREQUENCY === 'always') return false;
    try {
      return sessionStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  private markSeen(): void {
    if (POPUP_FREQUENCY === 'always') return;
    try {
      sessionStorage.setItem(STORAGE_KEY, '1');
    } catch {
      /* storage unavailable */
    }
  }

  private lockScroll(): void {
    document.body.style.overflow = 'hidden';
  }

  private unlockScroll(): void {
    document.body.style.overflow = '';
  }
}
