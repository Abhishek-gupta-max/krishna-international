import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { Job } from '../../core/models/domain.models';
import { PublicApiService } from '../../core/services/public-api.service';
import { JobCardComponent } from '../../shared/components/job-card/job-card.component';
import { RouterLink } from '@angular/router';
import { INDUSTRY_CARDS, OTHER_SECTORS, PROCESS_ICONS, PROCESS_STEPS, SECTORS, SERVICE_ICONS, SERVICES, WHY_CHOOSE_US, WHY_ICONS } from '../../core/models/reference-data';
import { flagFor } from '../../core/models/countries';
import { MagneticDirective, TiltDirective } from '../../shared/directives/tilt.directive';
import { SettingsService } from '../../core/services/settings.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { CertificateViewerComponent } from '../../shared/components/certificate-viewer/certificate-viewer.component';
import { RcNumberComponent } from '../../shared/components/rc-number/rc-number.component';
import { RevealDirective } from '../../shared/directives/reveal.directive';

/** Hero background slides: existing recruitment photographs, captioned by sector. */
const HERO_SLIDES = [
  { image: 'hero-workforce', caption: 'Construction & infrastructure', position: '70% 40%' },
  { image: 'service-overseas', caption: 'Overseas placement', position: '60% 50%' },
  { image: 'service-industrial', caption: 'Industrial workforce', position: '50% 50%' },
  { image: 'service-technical', caption: 'Technical & engineering', position: '50% 40%' },
];
const SLIDE_INTERVAL_MS = 6000;

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, IconComponent, RcNumberComponent, CertificateViewerComponent, RevealDirective, JobCardComponent, TiltDirective, MagneticDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss', './home-bento.scss'],
})
export class HomeComponent implements OnInit {
  protected readonly site = inject(SettingsService);
  private readonly api = inject(PublicApiService);

  // ---- Current / Upcoming Hiring (from the admin panel) ----
  protected readonly hiringCurrent = signal<Job[]>([]);
  protected readonly hiringUpcoming = signal<Job[]>([]);

  protected readonly services = SERVICES;
  protected readonly industries = INDUSTRY_CARDS;
  protected readonly otherSectors = OTHER_SECTORS;
  protected readonly steps = PROCESS_STEPS;
  protected readonly reasons = WHY_CHOOSE_US;
  protected readonly serviceIcons = SERVICE_ICONS;
  protected readonly whyIcons = WHY_ICONS;
  protected readonly processIcons = PROCESS_ICONS;
  protected readonly industryIcons: Record<string, string> = {
    Construction: 'hardhat',
    Healthcare: 'heart',
    Hospitality: 'utensils',
    'Oil & Gas': 'flame',
    Engineering: 'wrench',
    Manufacturing: 'factory',
  };

  // ---- Background photos for the cards (matched to each card's subject) ----
  protected readonly whyImages: Record<string, string> = {
    'Requirement-first approach': 'hero-workforce',
    'Screened profiles': 'service-technical',
    'Honest communication': 'about-interview',
    'Single point of contact': 'service-employer',
    'Strong local network': 'service-skilled',
    'Registered business': 'page-documents',
  };
  protected readonly processImages: Record<string, string> = {
    Registration: 'service-skilled',
    Screening: 'service-technical',
    Interview: 'about-interview',
    Documentation: 'page-documents',
    'Final Selection': 'service-employer',
    Deployment: 'service-overseas',
  };

  // ---- Live figures from published jobs (never hard-coded) ----
  private readonly allJobs = signal<Job[]>([]);
  /** Countries with published jobs, with real counts per hiring status. */
  protected readonly countryStats = computed(() => {
    const map = new Map<string, { country: string; current: number; upcoming: number; flag: string | null }>();
    for (const j of this.allJobs()) {
      const row = map.get(j.country) ?? { country: j.country, current: 0, upcoming: 0, flag: flagFor(j.country) };
      if (j.hiringStatus === 'upcoming') row.upcoming++;
      else row.current++;
      map.set(j.country, row);
    }
    return [...map.values()].sort((a, b) => b.current + b.upcoming - (a.current + a.upcoming) || a.country.localeCompare(b.country));
  });

  /** Why-choose-us figures: only verifiable values (live job data, our sector list, the MEA registration). */
  protected readonly stats = computed(() => {
    const s = this.site.settings();
    const openings = this.allJobs().filter((j) => j.hiringStatus !== 'upcoming').length;
    const countries = this.countryStats().length;
    const out: { value: string; label: string; note: string; icon: string; image: string; tone?: 'gold' }[] = [];
    if (s.mea_rc_number) {
      out.push({ value: 'MEA', label: 'Approved Recruiting Agent', note: s.mea_rc_valid_until ? `RC valid until ${s.mea_rc_valid_until}` : `RC No. ${s.mea_rc_number}`, icon: 'shield', image: 'page-documents', tone: 'gold' });
    }
    if (openings) out.push({ value: String(openings), label: openings === 1 ? 'Current opening' : 'Current openings', note: 'Live from our job board', icon: 'briefcase', image: 'hero-workforce' });
    if (countries) out.push({ value: String(countries), label: countries === 1 ? 'Hiring destination' : 'Hiring destinations', note: 'Countries with published jobs', icon: 'globe', image: 'service-overseas' });
    out.push({ value: String(SECTORS.length), label: 'Industry sectors', note: 'From construction to healthcare', icon: 'building', image: 'sector-logistics' });
    if (out.length < 4) out.push({ value: 'Gorakhpur', label: 'Office you can visit', note: 'Kudaghat, Uttar Pradesh', icon: 'pin', image: 'about-interview' });
    return out.slice(0, 4);
  });

  protected readonly testimonials = computed(() => (this.site.settings().testimonials ?? []).filter((t) => t?.name && t?.quote));
  protected readonly objectives = computed(() => this.site.settings().objectives ?? []);

  // ---- Hero background video ----
  private readonly heroVideo = viewChild<ElementRef<HTMLVideoElement>>('heroVideo');
  /** True once the video is actually playing (it then fades in over the slider). */
  protected readonly videoPlaying = signal(false);
  private videoObserver?: IntersectionObserver;

  /** Skip the video on slow / data-saver connections and when reduced motion is requested. */
  private canUseVideo(): boolean {
    if (typeof window === 'undefined' || this.reduceMotion) return false;
    const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (c?.saveData || (c?.effectiveType && ['slow-2g', '2g'].includes(c.effectiveType))) return false;
    return true;
  }

  private startVideo(): void {
    const v = this.heroVideo()?.nativeElement;
    if (!v || !this.canUseVideo()) return;
    v.muted = true; // required for autoplay on every browser
    v.src = this.site.settings().hero_video_url || 'assets/videos/hero-montage.mp4';
    v.addEventListener(
      'playing',
      () => {
        this.videoPlaying.set(true);
        this.stop(); // the slider is no longer needed
      },
      { once: true }
    );
    v.addEventListener('error', () => this.videoPlaying.set(false), { once: true });
    v.play().catch(() => this.videoPlaying.set(false)); // autoplay blocked → keep the slider
    // Pause while the hero is off screen to save battery and CPU.
    this.videoObserver = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: 0.05 });
    this.videoObserver.observe(v);
  }

  // ---- Hero slider ----
  protected readonly slides = HERO_SLIDES;
  protected readonly current = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;
  private paused = false;
  private readonly reduceMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.stop();
      this.videoObserver?.disconnect();
    });
    // Start the video only after the page has fully loaded, so it never delays the first paint.
    afterNextRender(() => {
      const go = () => setTimeout(() => this.startVideo(), 300);
      if (document.readyState === 'complete') go();
      else window.addEventListener('load', go, { once: true });
    });
  }

  ngOnInit(): void {
    this.loadAllJobs(1, []);
    this.api.hiring().subscribe({
      next: (h) => {
        this.hiringCurrent.set(h.current.slice(0, 3));
        this.hiringUpcoming.set(h.upcoming.slice(0, 3));
      },
      error: () => {
        /* section stays hidden if the API is unavailable */
      },
    });
    // No autoplay when the visitor prefers reduced motion; arrows and dots still work.
    if (!this.reduceMotion) this.start();
  }

  protected next(): void {
    this.go((this.current() + 1) % this.slides.length);
  }

  protected prev(): void {
    this.go((this.current() - 1 + this.slides.length) % this.slides.length);
  }

  protected go(i: number): void {
    this.current.set(i);
    this.restart();
  }

  protected pause(): void {
    this.paused = true;
  }

  protected resume(): void {
    this.paused = false;
  }

  private start(): void {
    this.stop();
    this.timer = setInterval(() => {
      if (!this.paused && !document.hidden) this.current.update((c) => (c + 1) % this.slides.length);
    }, SLIDE_INTERVAL_MS);
  }

  private restart(): void {
    if (this.timer) this.start();
  }

  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** All published jobs (current + upcoming), up to 5 pages of 50, for country cards and figures. */
  private loadAllJobs(page: number, acc: Job[]): void {
    this.api.jobs({ page, limit: 50 }).subscribe({
      next: (res) => {
        const all = [...acc, ...res.items];
        if (res.meta && page < res.meta.totalPages && page < 5) this.loadAllJobs(page + 1, all);
        else this.allJobs.set(all);
      },
      error: () => this.allJobs.set(acc),
    });
  }

  protected pad(n: number): string {
    return String(n).padStart(2, '0');
  }
}
