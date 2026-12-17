import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Company logo: the K-feather-plane mark plus the wordmark, set the same way as the logo artwork
 * (navy "KRISHNA INTERNATIONAL", teal "OVERSEAS SERVICES" between gold rules).
 * `variant="light"` is for dark backgrounds: the mark sits on a white tile so the navy K stays visible.
 */
@Component({
  selector: 'app-logo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="logo" [class.logo--light]="variant() === 'light'" [class.logo--compact]="compact()">
      <span class="logo__mark">
        <img
          src="assets/images/brand/logo-mark-96.webp"
          srcset="assets/images/brand/logo-mark-96.webp 96w, assets/images/brand/logo-mark-160.webp 160w, assets/images/brand/logo-mark-320.webp 320w"
          sizes="56px"
          width="56"
          height="56"
          alt=""
          decoding="async"
        />
      </span>
      <span class="logo__text">
        <span class="logo__name">Krishna International</span>
        <span class="logo__sub">Overseas Services</span>
      </span>
    </span>
  `,
  styles: `
    .logo { display: inline-flex; align-items: center; gap: 10px; color: var(--navy-900); }
    .logo__mark { display: inline-flex; flex: none; width: 54px; height: 54px; }
    .logo__mark img { width: 100%; height: 100%; object-fit: contain; }
    .logo__text { display: flex; flex-direction: column; align-items: flex-start; line-height: 1; }
    .logo__name {
      font-size: 1.0625rem; font-weight: 800; letter-spacing: .045em; text-transform: uppercase; white-space: nowrap;
    }
    .logo__sub {
      display: inline-flex; align-items: center; gap: 6px; margin-top: 6px;
      font-size: .625rem; font-weight: 600; letter-spacing: .26em; text-transform: uppercase; color: var(--teal-600); white-space: nowrap;
    }
    .logo__sub::before, .logo__sub::after { content: ''; width: 12px; height: 2px; border-radius: 2px; background: var(--gold-500); }

    .logo--light { color: #fff; }
    .logo--light .logo__sub { color: var(--teal-300); }
    .logo--light .logo__mark { padding: 5px; border-radius: 12px; background: #fff; box-shadow: 0 4px 14px rgba(0,0,0,.18); }

    .logo--compact { gap: 8px; }
    .logo--compact .logo__mark { width: 40px; height: 40px; }
    .logo--compact .logo__name { font-size: .78rem; letter-spacing: .02em; }
    .logo--compact .logo__sub { margin-top: 4px; font-size: .5rem; letter-spacing: .2em; }
    .logo--compact .logo__sub::before, .logo--compact .logo__sub::after { width: 8px; }

    @media (max-width: 400px) {
      .logo__mark { width: 44px; height: 44px; }
      .logo__name { font-size: .875rem; letter-spacing: .03em; }
      .logo__sub { font-size: .5625rem; letter-spacing: .18em; }
      .logo__sub::before, .logo__sub::after { width: 8px; }
    }
    @media (max-width: 359.98px) {
      .logo { gap: 6px; }
      .logo__mark { width: 38px; height: 38px; }
      .logo__name { font-size: .75rem; letter-spacing: .01em; }
      .logo__sub { font-size: .5rem; letter-spacing: .12em; gap: 4px; }
      .logo__sub::before, .logo__sub::after { width: 6px; }
    }
  `,
})
export class LogoComponent {
  readonly variant = input<'dark' | 'light'>('dark');
  readonly compact = input(false);
}
