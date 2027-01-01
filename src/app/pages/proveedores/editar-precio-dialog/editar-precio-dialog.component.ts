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
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { ProveedorService } from '../services/proveedor.service';
import { PrecioProveedor } from '../models/proveedor.model';
import { PRECIO_COMPRA_MAX } from '../precio-proveedor-dialog/precio-proveedor-dialog.component';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

const SAVE_ERROR_KEYS: Record<string, string> = {
  'PrecioProveedor.NotFound': 'proveedores.precios.editar.errors.no-existe',
  'PrecioProveedor.Cerrado': 'proveedores.precios.editar.errors.cerrado',
};

@Component({
  selector: 'app-editar-precio-dialog',
  standalone: true,
  templateUrl: './editar-precio-dialog.component.html',
  providers: [provideTranslocoScope('proveedores')],
  imports: [ConfirmarDirective, 
    ReactiveFormsModule,
    TranslocoModule,
    MatDialogModule,
    MaterialModule,
  ],
})
export class EditarPrecioDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ProveedorService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly dialogRef = inject(
    MatDialogRef<EditarPrecioDialogComponent, boolean>
  );
  readonly precio = inject<PrecioProveedor>(MAT_DIALOG_DATA);

  readonly saving = signal(false);
  readonly form = this.fb.group({
    costoPorUnidadBase: [
      this.precio.costoPorUnidadBase as number | null,
      [
        Validators.required,
        Validators.min(0),
        Validators.max(PRECIO_COMPRA_MAX),
      ],
    ],
    leadTimeDias: [
      this.precio.leadTimeDias as number | null,
      [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)],
    ],
    cantidadMinCompra: [
      this.precio.cantidadMinCompra as number | null,
      [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)],
    ],
  });

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { costoPorUnidadBase, leadTimeDias, cantidadMinCompra } =
      this.form.getRawValue();
    this.saving.set(true);
    this.service
      .actualizarPrecio(this.precio.id, {
        costoPorUnidadBase: costoPorUnidadBase!,
        leadTimeDias: leadTimeDias!,
        cantidadMinCompra: cantidadMinCompra!,
      })
      .subscribe({
        next: () => {
          this.notifier.showSuccess(
            this.transloco.translate('proveedores.precios.editar.success')
          );
          this.dialogRef.close(true);
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.notifier.showError(
            this.transloco.translate(
              saveErrorKey(
                err,
                SAVE_ERROR_KEYS,
                'proveedores.precios.editar.errors.guardar'
              )
            )
          );
        },
      });
  }
}
