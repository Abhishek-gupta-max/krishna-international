import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AppError } from '../../../core/models/api.models';
import { AuthService } from '../../../core/services/auth.service';
import { FieldErrorComponent } from '../../../shared/components/field-error/field-error.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LogoComponent } from '../../../shared/components/logo/logo.component';

const strongPassword = (c: AbstractControl): ValidationErrors | null => {
  const v = String(c.value ?? '');
  if (!v) return null;
  return /[A-Za-z]/.test(v) && /[0-9]/.test(v) ? null : { weak: true };
};
const matches = (group: AbstractControl): ValidationErrors | null =>
  group.get('newPassword')?.value === group.get('confirm')?.value ? null : { mismatch: true };

/**
 * Admin "Forgot password" (request a reset link by email) and "Reset password"
 * (choose a new password from the emailed link). Mode comes from the route data.
 */
@Component({
  selector: 'app-password-reset',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, FieldErrorComponent, IconComponent, LogoComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  template: `
    <div class="login">
      <div class="login__card">
        <a routerLink="/" class="login__logo" aria-label="Back to website"><app-logo /></a>

        @if (mode() === 'forgot') {
          <h1>Forgot password</h1>
          <p class="login__sub">Enter your admin email. If it belongs to an admin account, we'll email you a link to choose a new password.</p>
          @if (sent()) {
            <div class="alert alert--success" role="status">
              <app-icon name="check-circle" />
              <p>{{ sent() }} The link is valid for 30 minutes. Check your spam folder if it doesn't arrive.</p>
            </div>
          } @else {
            @if (error()) {
              <div class="alert alert--error" role="alert"><app-icon name="alert" /><p>{{ error() }}</p></div>
            }
            <form [formGroup]="emailForm" (ngSubmit)="request()" novalidate>
              <div class="field">
                <label class="label" for="f-email">Email</label>
                <input id="f-email" class="input" type="email" formControlName="email" autocomplete="username" />
                <app-field-error [control]="emailForm.controls.email" label="Email" />
              </div>
              <button type="submit" class="btn btn--block btn--lg" [disabled]="loading()">
                @if (loading()) {
                  <span class="spinner" aria-hidden="true"></span>
                }
                Send reset link
              </button>
            </form>
          }
        } @else {
          <h1>Choose a new password</h1>
          <p class="login__sub">At least 10 characters, with letters and numbers. You'll be signed out on every other device.</p>
          @if (!token()) {
            <div class="alert alert--error" role="alert">
              <app-icon name="alert" /><p>This reset link is incomplete. Please request a new one.</p>
            </div>
            <a routerLink="/admin/forgot-password" class="btn btn--block">Request a new link</a>
          } @else {
            @if (error()) {
              <div class="alert alert--error" role="alert"><app-icon name="alert" /><p>{{ error() }}</p></div>
            }
            <form [formGroup]="passForm" (ngSubmit)="reset()" novalidate>
              <div class="field">
                <label class="label" for="r-pass">New password</label>
                <input id="r-pass" class="input" type="password" formControlName="newPassword" autocomplete="new-password" />
                @if (passForm.controls.newPassword.touched && passForm.controls.newPassword.hasError('weak')) {
                  <span class="error-text">Use both letters and numbers.</span>
                }
                <app-field-error [control]="passForm.controls.newPassword" label="New password" />
              </div>
              <div class="field">
                <label class="label" for="r-confirm">Confirm new password</label>
                <input id="r-confirm" class="input" type="password" formControlName="confirm" autocomplete="new-password" />
                @if (passForm.controls.confirm.touched && passForm.hasError('mismatch')) {
                  <span class="error-text">The passwords don't match.</span>
                }
              </div>
              <button type="submit" class="btn btn--block btn--lg" [disabled]="loading()">
                @if (loading()) {
                  <span class="spinner" aria-hidden="true"></span>
                }
                Save new password
              </button>
            </form>
          }
        }
        <a routerLink="/admin/login" class="login__alt">Back to sign in</a>
      </div>
      <a routerLink="/" class="login__back"><app-icon name="arrow-left" [size]="16" /> Back to website</a>
    </div>
  `,
  styles: `
    .login { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; padding: 24px 16px; background: var(--grey-50); }
    .login__card { width: min(420px, 100%); padding: clamp(24px, 5vw, 40px); background: #fff; border: 1px solid var(--color-border); border-top: 3px solid var(--navy-900); border-radius: var(--radius-lg); }
    .login__card form { display: grid; gap: 18px; }
    .login__logo { display: inline-block; margin-bottom: 28px; text-decoration: none; }
    .login h1 { margin-bottom: 4px; font-size: 1.375rem; }
    .login__sub { margin-bottom: 24px; font-size: var(--fs-sm); color: var(--grey-500); }
    .login .alert { margin-bottom: 18px; }
    .login__alt { display: block; margin-top: 18px; font-size: var(--fs-sm); text-align: center; }
    .login__back { display: inline-flex; align-items: center; gap: 6px; font-size: var(--fs-sm); color: var(--grey-600); text-decoration: none; }
  `,
})
export class PasswordResetComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** ?token=… from the emailed link */
  readonly token = input<string>('');

  protected readonly mode = signal<'forgot' | 'reset'>('forgot');
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly sent = signal<string | null>(null);

  protected readonly emailForm = this.fb.nonNullable.group({ email: ['', [Validators.required, Validators.email]] });
  protected readonly passForm = this.fb.nonNullable.group(
    {
      newPassword: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(128), strongPassword]],
      confirm: ['', Validators.required],
    },
    { validators: matches }
  );

  ngOnInit(): void {
    this.mode.set(this.route.snapshot.data['mode'] === 'reset' ? 'reset' : 'forgot');
  }

  request(): void {
    this.error.set(null);
    if (this.emailForm.invalid) {
      this.emailForm.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.auth
      .forgotPassword(this.emailForm.getRawValue().email)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => this.sent.set(res.message),
        error: (e: AppError) => this.error.set(e.message),
      });
  }

  reset(): void {
    this.error.set(null);
    if (this.passForm.invalid) {
      this.passForm.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.auth
      .resetPassword(this.token(), this.passForm.getRawValue().newPassword)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: () => this.router.navigate(['/admin/login'], { queryParams: { reset: 1 } }),
        error: (e: AppError) => this.error.set(e.message),
      });
  }
}
