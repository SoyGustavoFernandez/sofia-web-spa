import { Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { AuthService } from '@core/auth/auth.service';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { MaterialModule } from '@shared/material.module';
import { LegalService } from '@shared/services/legal.service';

@Component({
  selector: 'app-terminos-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, TranslocoModule, MaterialModule],
  providers: [provideTranslocoScope('legal')],
  templateUrl: './terminos-dialog.component.html',
})
export class TerminosDialogComponent {
  private readonly version = inject<string>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<TerminosDialogComponent>>(MatDialogRef);
  private readonly legal = inject(LegalService);
  private readonly auth = inject(AuthService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly transloco = inject(TranslocoService);

  readonly acepto = new FormControl(false, { nonNullable: true, validators: Validators.requiredTrue });
  readonly guardando = signal(false);

  aceptar(): void {
    if (this.acepto.invalid) return;
    this.guardando.set(true);
    this.legal.aceptarTerminos(this.version).subscribe({
      next: () => this.ref.close(true),
      error: (err: unknown) => {
        this.guardando.set(false);
        this.notifier.showServerError(err, this.transloco.translate('legal.aceptacion.error'));
      },
    });
  }

  salir(): void {
    this.ref.close(false);
    this.auth.logout();
  }
}
