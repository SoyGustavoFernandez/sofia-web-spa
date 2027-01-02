import { formatDate } from '@angular/common';
import { Component, computed, inject, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatDivider } from '@angular/material/divider';
import { MatIcon } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { map } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { environment } from '@environment/environment';
import { ConfirmDialogComponent } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { dateLocaleForLang } from '@shared/date/sofia-date-adapter';
import { initials } from './initials.util';

const LANGUAGES = [
  { code: 'es', name: 'Español' },
  { code: 'en', name: 'English' },
] as const;

@Component({
  selector: 'app-top-bar',
  standalone: true,
  imports: [
    MatButton,
    MatDivider,
    MatIcon,
    MatIconButton,
    MatMenuModule,
    RouterLink,
    TranslocoModule,
  ],
  templateUrl: './top-bar.component.html',
  styleUrl: './top-bar.component.scss',
})
export class TopBarComponent {
  readonly menuToggled = output<void>();

  private readonly transloco = inject(TranslocoService);
  private readonly dialog = inject(MatDialog);
  private readonly auth = inject(AuthService);

  readonly languages = LANGUAGES;
  readonly language = signal(this.transloco.getActiveLang());
  readonly appVersion = environment.appVersion;

  // Emits again when the language file is loaded, so the format and the locale always match
  readonly today = toSignal(
    this.transloco
      .selectTranslate<string>('header.date-format')
      .pipe(
        map(format =>
          formatDate(
            new Date(),
            format,
            dateLocaleForLang(this.transloco.getActiveLang())
          )
        )
      ),
    { initialValue: '' }
  );

  readonly userName = computed(() => {
    const user = this.auth.currentUser();
    return user?.fullName?.trim() || user?.unique_name || user?.sub || '—';
  });
  readonly userInitials = computed(() => initials(this.userName()));
  readonly companyName = computed(
    () => this.auth.currentUser()?.nombreEmpresa || '—'
  );

  changeLanguage(code: string): void {
    if (code === this.language()) return;
    this.dialog
      .open(ConfirmDialogComponent, {
        width: '400px',
        data: {
          title: this.transloco.translate('CONFIRMATION.CHANGE_LANGUAGE_TITLE'),
          message: this.transloco.translate(
            'CONFIRMATION.CHANGE_LANGUAGE_MESSAGE'
          ),
        },
      })
      .afterClosed()
      .subscribe((confirmed?: boolean) => {
        if (!confirmed) return;
        this.transloco.setActiveLang(code);
        this.language.set(code);
      });
  }

  logout(): void {
    this.auth.logout();
  }
}
