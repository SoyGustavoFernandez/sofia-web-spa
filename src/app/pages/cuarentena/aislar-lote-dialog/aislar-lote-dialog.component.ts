import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import {
  TranslocoModule,
  TranslocoService,
  provideTranslocoScope,
} from '@jsverse/transloco';
import { MaterialModule } from '@shared/material.module';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { CuarentenaService } from '../services/cuarentena.service';
import { cuarentenaErrorKey } from '../cuarentena-error.util';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

export interface AislarLoteDialogData {
  loteId: string;
  numeroLote: string;
  productoNombre: string;
  cantidadFisica: number;
}

@Component({
  selector: 'app-aislar-lote-dialog',
  standalone: true,
  templateUrl: './aislar-lote-dialog.component.html',
  providers: [provideTranslocoScope('cuarentena')],
  imports: [ConfirmarDirective, 
    ReactiveFormsModule,
    TranslocoModule,
    MatDialogModule,
    MaterialModule,
  ],
})
export class AislarLoteDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(CuarentenaService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly dialogRef = inject(
    MatDialogRef<AislarLoteDialogComponent, boolean>
  );
  readonly data = inject<AislarLoteDialogData>(MAT_DIALOG_DATA);

  readonly saving = signal(false);
  readonly form = this.fb.group({
    cantidadAislada: [
      this.data.cantidadFisica as number | null,
      [
        Validators.required,
        Validators.min(0.0001),
        Validators.max(this.data.cantidadFisica),
      ],
    ],
    motivoAislamiento: ['', [Validators.required, Validators.maxLength(50)]],
  });

  confirmar(): void {
    this.form.markAllAsTouched();
    const { cantidadAislada, motivoAislamiento } = this.form.getRawValue();
    if (this.form.invalid || !motivoAislamiento?.trim()) return;

    this.saving.set(true);
    this.service
      .aislar({
        loteId: this.data.loteId,
        cantidadAislada: cantidadAislada!,
        motivoAislamiento: motivoAislamiento.trim(),
      })
      .subscribe({
        next: () => {
          this.notifier.showSuccess(
            this.transloco.translate('cuarentena.isolate.success')
          );
          this.dialogRef.close(true);
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.notifier.showError(
            this.transloco.translate(
              cuarentenaErrorKey(err, 'cuarentena.errors.aislar')
            )
          );
        },
      });
  }
}
