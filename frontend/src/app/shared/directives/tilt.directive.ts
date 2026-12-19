import { Directive, ElementRef, inject, input, NgZone, OnDestroy, OnInit } from '@angular/core';

const canHover = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Subtle 3D tilt that follows the pointer (desktop only; off for touch and reduced motion).
 * Sets --tilt-x / --tilt-y (degrees) and --glare-x / --glare-y (%) on the element; CSS applies them.
 * Runs outside Angular change detection, one rAF per frame.
 */
@Directive({ selector: '[appTilt]', standalone: true })
export class TiltDirective implements OnInit, OnDestroy {
  private readonly el = inject(ElementRef<HTMLElement>);
  private readonly zone = inject(NgZone);
  /** Maximum tilt in degrees. */
  readonly appTilt = input<number | string>(6);
  private frame = 0;
  private off: (() => void)[] = [];

  ngOnInit(): void {
    if (!canHover()) return;
    const node = this.el.nativeElement as HTMLElement;
    const max = Number(this.appTilt()) || 6;
    node.classList.add('has-tilt');
    this.zone.runOutsideAngular(() => {
      const move = (e: PointerEvent) => {
        cancelAnimationFrame(this.frame);
        this.frame = requestAnimationFrame(() => {
          const r = node.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width;
          const py = (e.clientY - r.top) / r.height;
          node.style.setProperty('--tilt-x', `${((0.5 - py) * max).toFixed(2)}deg`);
          node.style.setProperty('--tilt-y', `${((px - 0.5) * max).toFixed(2)}deg`);
          node.style.setProperty('--glare-x', `${(px * 100).toFixed(1)}%`);
          node.style.setProperty('--glare-y', `${(py * 100).toFixed(1)}%`);
        });
      };
      const leave = () => {
        cancelAnimationFrame(this.frame);
        node.style.setProperty('--tilt-x', '0deg');
        node.style.setProperty('--tilt-y', '0deg');
      };
      node.addEventListener('pointermove', move);
      node.addEventListener('pointerleave', leave);
      this.off.push(() => node.removeEventListener('pointermove', move), () => node.removeEventListener('pointerleave', leave));
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    this.off.forEach((f) => f());
  }
}

/**
 * "Magnetic" hover for call-to-action buttons: the button drifts a few pixels toward the pointer.
 * Desktop only; off for touch and reduced motion.
 */
@Directive({ selector: '[appMagnetic]', standalone: true })
export class MagneticDirective implements OnInit, OnDestroy {
  private readonly el = inject(ElementRef<HTMLElement>);
  private readonly zone = inject(NgZone);
  /** Maximum shift in px. */
  readonly appMagnetic = input<number | string>(6);
  private frame = 0;
  private off: (() => void)[] = [];

  ngOnInit(): void {
    if (!canHover()) return;
    const node = this.el.nativeElement as HTMLElement;
    const max = Number(this.appMagnetic()) || 6;
    node.classList.add('has-magnet');
    this.zone.runOutsideAngular(() => {
      const move = (e: PointerEvent) => {
        cancelAnimationFrame(this.frame);
        this.frame = requestAnimationFrame(() => {
          const r = node.getBoundingClientRect();
          const dx = ((e.clientX - (r.left + r.width / 2)) / (r.width / 2)) * max;
          const dy = ((e.clientY - (r.top + r.height / 2)) / (r.height / 2)) * max * 0.6;
          node.style.setProperty('--mag-x', `${dx.toFixed(1)}px`);
          node.style.setProperty('--mag-y', `${dy.toFixed(1)}px`);
        });
      };
      const leave = () => {
        cancelAnimationFrame(this.frame);
        node.style.setProperty('--mag-x', '0px');
        node.style.setProperty('--mag-y', '0px');
      };
      node.addEventListener('pointermove', move);
      node.addEventListener('pointerleave', leave);
      this.off.push(() => node.removeEventListener('pointermove', move), () => node.removeEventListener('pointerleave', leave));
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    this.off.forEach((f) => f());
  }
}
