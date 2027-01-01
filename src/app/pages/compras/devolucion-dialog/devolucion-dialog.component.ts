import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { MaterialModule } from '@shared/material.module';
import { Devolvible, MOTIVOS_DEVOLUCION } from '../models/compra.model';
import { CompraService } from '../services/compra.service';
import { MatDialog } from '@angular/material/dialog';
import { pedirConfirmacion } from '@shared/utils/confirmar.util';

export interface DevolucionDialogData {
  ordenId: string;
  devolvibles: Devolvible[];
}

// Quantities are in base units and only lots that can still go back are listed
@Component({
  selector: 'app-devolucion-dialog',
  standalone: true,
  templateUrl: './devolucion-dialog.component.html',
  styleUrl: './devolucion-dialog.component.scss',
  providers: [provideTranslocoScope('compras')],
  imports: [CommonModule, ReactiveFormsModule, MatDialogActions, MatDialogContent, MatDialogTitle, MaterialModule, TranslocoModule],
})
export class DevolucionDialogComponent {
  private readonly service = inject(CompraService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly dialog = inject(MatDialog);
  private readonly dialogRef = inject(MatDialogRef<DevolucionDialogComponent, boolean>);
  private readonly data = inject<DevolucionDialogData>(MAT_DIALOG_DATA);

  readonly saving = signal(false);
  readonly motivos = MOTIVOS_DEVOLUCION;
  readonly motivo = new FormControl(0, { nonNullable: true });
  readonly notas = new FormControl('', { nonNullable: true, validators: Validators.maxLength(500) });
  readonly filas = this.data.devolvibles.map(linea => ({
    linea,
    cantidad: new FormControl<number | null>(null, [Validators.min(0), Validators.max(linea.disponible)]),
  }));

  guardar(): void {
    const lineas = this.filas
      .filter(f => f.cantidad.value)
      .map(f => ({ recepcionDetalleId: f.linea.recepcionDetalleId, cantidadBase: f.cantidad.value! }));
    if (!lineas.length || this.filas.some(f => f.cantidad.invalid)) {
      this.filas.forEach(f => f.cantidad.markAsTouched());
      this.notifier.showError(this.transloco.translate('compras.devolucion.incompleta'));
      return;
    }
    pedirConfirmacion(this.dialog, this.transloco.translate('compras.confirmar.devolver.titulo'), this.transloco.translate('compras.confirmar.devolver.mensaje')).subscribe(() => this.registrar(lineas));
  }

  private registrar(lineas: { recepcionDetalleId: string; cantidadBase: number }[]): void {
    this.saving.set(true);
    this.service
      .devolver(this.data.ordenId, { motivo: this.motivo.value, notas: this.notas.value || null, lineas })
      .subscribe({
        next: () => {
          this.notifier.showSuccess(this.transloco.translate('compras.devolucion.guardada'));
          this.dialogRef.close(true);
        },
        error: () => {
          this.saving.set(false);
          this.notifier.showError(this.transloco.translate('compras.devolucion.error'));
        },
      });
  }

  cancelar(): void {
    this.dialogRef.close(false);
  }
}
