import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { MaterialModule } from '@shared/material.module';
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { TipoComprobante } from '../../series-fiscales/models/serie-fiscal.model';
import { SerieFiscalService } from '../../series-fiscales/services/serie-fiscal.service';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

const SERIE_ERROR_KEYS: Record<string, string> = {
  'SerieFiscal.PrefijoDuplicado': 'primerosPasos.serie.errors.prefijoDuplicado',
  'SerieFiscal.ActivaDuplicada': 'primerosPasos.serie.errors.activaDuplicada',
};

// The first boleta series of the branch, prefilled with the usual starting numbering
@Component({
  selector: 'app-serie-boleta-dialog',
  standalone: true,
  templateUrl: './serie-boleta-dialog.component.html',
  providers: [provideTranslocoScope('primerosPasos')],
  imports: [ConfirmarDirective, ReactiveFormsModule, MatDialogActions, MatDialogContent, MatDialogTitle, MaterialModule, TranslocoModule],
})
export class SerieBoletaDialogComponent {
  private readonly service = inject(SerieFiscalService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly data = inject<{ sucursalId: string }>(MAT_DIALOG_DATA);
  readonly dialogRef = inject(MatDialogRef<SerieBoletaDialogComponent>);

  readonly saving = signal(false);

  readonly form = inject(FormBuilder).nonNullable.group({
    prefijoSerie: ['B001', [Validators.required, Validators.pattern(/^B[A-Z0-9]{3}$/)]],
    correlativoActual: [0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
  });

  guardar(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    this.saving.set(true);
    this.service
      .create({
        ...this.form.getRawValue(),
        sucursalId: this.data.sucursalId,
        tipoComprobante: TipoComprobante.Boleta,
        estadoSerie: 'Activa',
      })
      .subscribe({
        next: () => {
          this.notifier.showSuccess(this.transloco.translate('primerosPasos.serie.success'));
          this.dialogRef.close(true);
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.notifier.showError(this.transloco.translate(saveErrorKey(err, SERIE_ERROR_KEYS, 'primerosPasos.serie.errors.guardar')));
        },
      });
  }
}
