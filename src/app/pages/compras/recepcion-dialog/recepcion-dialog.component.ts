import { CommonModule } from '@angular/common';
import { Component, ElementRef, inject, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { MaterialModule } from '@shared/material.module';
import { toLocalMidnightIso } from '@shared/utils/date-only.util';
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { OrdenCompra, OrdenCompraLinea, RecibirOrdenRequest } from '../models/compra.model';
import { CompraService } from '../services/compra.service';
import { MatDialog } from '@angular/material/dialog';
import { pedirConfirmacion } from '@shared/utils/confirmar.util';

const ERRORES: Record<string, string> = {
  'OrdenCompra.Lote.CaducidadDistinta': 'compras.recepcion.errores.caducidad-distinta',
  'Inventario.Lote.Vencido': 'compras.recepcion.errores.vencido',
  'LoteInventario.FechaCaducidad': 'compras.recepcion.errores.vencido',
  'Inventario.Lote.Cuarentena': 'compras.recepcion.errores.cuarentena',
  'OrdenCompra.Estado.Invalido': 'compras.recepcion.errores.estado',
};

export type RecepcionFila = FormGroup<{
  cantidad: FormControl<number | null>;
  numeroLote: FormControl<string>;
  fechaCaducidad: FormControl<Date | null>;
  costoUnitario: FormControl<number | null>;
}>;

interface Grupo {
  linea: OrdenCompraLinea;
  filas: FormArray<RecepcionFila>;
}

// A line counts as received only when a quantity is typed; an empty one stays pending
@Component({
  selector: 'app-recepcion-dialog',
  standalone: true,
  templateUrl: './recepcion-dialog.component.html',
  styleUrl: './recepcion-dialog.component.scss',
  providers: [provideTranslocoScope('compras')],
  imports: [CommonModule, ReactiveFormsModule, MatDialogActions, MatDialogContent, MatDialogTitle, MaterialModule, TranslocoModule],
})
export class RecepcionDialogComponent {
  private readonly service = inject(CompraService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly dialog = inject(MatDialog);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly dialogRef = inject(MatDialogRef<RecepcionDialogComponent, RecibirOrdenRequest>);
  readonly orden = inject<OrdenCompra>(MAT_DIALOG_DATA);

  readonly saving = signal(false);
  // A lot sells through its expiry day, so today is still accepted
  readonly hoy = new Date(new Date().setHours(0, 0, 0, 0));
  readonly documento = new FormControl('', { nonNullable: true, validators: Validators.maxLength(50) });
  readonly grupos: Grupo[] = this.orden.lineas.map(linea => ({
    linea,
    filas: new FormArray<RecepcionFila>([this.crearFila(linea, Math.max(linea.cantidad - linea.cantidadRecibida, 0))]),
  }));

  agregarLote(grupo: Grupo): void {
    grupo.filas.push(this.crearFila(grupo.linea, 0));
  }

  // The last row of a product stays, so it can always be received
  quitarLote(grupo: Grupo, index: number): void {
    if (grupo.filas.length <= 1) return;
    const fila = grupo.filas.at(index);
    pedirConfirmacion(this.dialog, this.transloco.translate('compras.confirmar.quitar-lote.titulo'), this.transloco.translate('compras.confirmar.quitar-lote.mensaje')).subscribe(() => grupo.filas.removeAt(grupo.filas.controls.indexOf(fila)));
  }

  completo(linea: OrdenCompraLinea): boolean {
    return linea.cantidadRecibida >= linea.cantidad;
  }

  guardar(): void {
    const lineas: RecibirOrdenRequest['lineas'] = [];
    let incompleta = false;
    for (const { linea, filas } of this.grupos) {
      for (const fila of filas.controls) {
        this.marcarFaltantes(fila);
        if (fila.invalid) incompleta = true;
        const { cantidad, numeroLote, fechaCaducidad, costoUnitario } = fila.getRawValue();
        const caducidad = toLocalMidnightIso(fechaCaducidad);
        if (fila.invalid || !cantidad || !caducidad) continue;
        lineas.push({ detalleId: linea.id, cantidad, numeroLote: numeroLote.trim(), fechaCaducidad: caducidad, costoUnitario: costoUnitario! });
      }
    }
    if (incompleta || lineas.length === 0 || this.documento.invalid) {
      this.notifier.showError(this.transloco.translate('compras.recepcion.incompleta'));
      // The dialog scrolls, so the first field in red may be out of sight
      setTimeout(() => this.host.nativeElement.querySelector('.mat-form-field-invalid')?.scrollIntoView({ block: 'center' }));
      return;
    }
    const body: RecibirOrdenRequest = { documento: this.documento.value || null, lineas };
    pedirConfirmacion(this.dialog, this.transloco.translate('compras.confirmar.recibir.titulo'), this.transloco.translate('compras.confirmar.recibir.mensaje')).subscribe(() => this.registrar(body));
  }

  private registrar(body: RecibirOrdenRequest): void {
    this.saving.set(true);
    this.service.recibir(this.orden.id, body).subscribe({
      next: () => {
        this.notifier.showSuccess(this.transloco.translate('compras.recepcion.guardada'));
        this.dialogRef.close(body);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.notifier.showError(this.transloco.translate(saveErrorKey(err, ERRORES, 'compras.recepcion.save-error')));
      },
    });
  }

  cancelar(): void {
    this.dialogRef.close();
  }

  // Only rows with a quantity are being received, so only those need the rest of the data
  private marcarFaltantes(fila: RecepcionFila): void {
    const { cantidad, numeroLote, fechaCaducidad, costoUnitario } = fila.controls;
    for (const control of [cantidad, numeroLote, fechaCaducidad, costoUnitario]) control.updateValueAndValidity();
    if (!cantidad.value) return;
    const faltantes: [FormControl, boolean][] = [
      [cantidad, cantidad.value < 0],
      [numeroLote, !numeroLote.value.trim()],
      [fechaCaducidad, !fechaCaducidad.value],
      [costoUnitario, costoUnitario.value === null || costoUnitario.value < 0],
    ];
    for (const [control, falta] of faltantes) {
      if (!falta) continue;
      control.setErrors({ ...control.errors, required: true });
      control.markAsTouched();
    }
  }

  private crearFila(linea: OrdenCompraLinea, pendiente: number): RecepcionFila {
    return new FormGroup({
      cantidad: new FormControl<number | null>(pendiente),
      numeroLote: new FormControl('', { nonNullable: true }),
      fechaCaducidad: new FormControl<Date | null>(null),
      costoUnitario: new FormControl<number | null>(linea.costoUnitario),
    });
  }
}
