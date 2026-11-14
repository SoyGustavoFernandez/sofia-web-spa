import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { TranslocoModule, provideTranslocoScope } from '@jsverse/transloco';
import { MaterialModule } from '@shared/material.module';

export interface SuscripcionFechaDialogData {
  // i18n keys under the empresa scope
  titleKey: string;
  messageKey: string;
  empresa: string;
  // Current expiry of the company, used as the starting point when it is still in the future
  fechaVencimiento: string;
}

// Shortcuts offered next to the date picker, in months
export const ATAJOS_MESES: readonly number[] = [1, 3, 6, 12];

// A renewal paid early starts where the current period ends, so the company never loses days it already had
export function fechaBase(fechaVencimiento: string, hoy: Date): Date {
  const actual = new Date(fechaVencimiento);
  const base = actual.getTime() > hoy.getTime() ? actual : hoy;
  return new Date(base.getFullYear(), base.getMonth(), base.getDate());
}

export function sumarMeses(fecha: Date, meses: number): Date {
  const resultado = new Date(fecha.getFullYear(), fecha.getMonth() + meses, fecha.getDate());
  // Day overflow (31 Jan + 1 month) falls back to the last day of the target month
  if (resultado.getDate() !== fecha.getDate()) resultado.setDate(0);
  return resultado;
}

// The company keeps access through the whole chosen day in the operator's time zone
export function finDelDiaIso(fecha: Date): string {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate(), 23, 59, 59).toISOString();
}

// Asks until which day the company stays active; closes with that day's end as ISO, or undefined when cancelled
@Component({
  selector: 'app-suscripcion-fecha-dialog',
  standalone: true,
  templateUrl: './suscripcion-fecha-dialog.component.html',
  providers: [provideTranslocoScope('empresa')],
  imports: [ReactiveFormsModule, TranslocoModule, MaterialModule],
})
export class SuscripcionFechaDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject<MatDialogRef<SuscripcionFechaDialogComponent, string>>(MatDialogRef);
  readonly data = inject<SuscripcionFechaDialogData>(MAT_DIALOG_DATA);

  readonly atajos = ATAJOS_MESES;
  readonly manana = this.diasDesdeHoy(1);
  private readonly base = fechaBase(this.data.fechaVencimiento, new Date());

  readonly form = this.fb.group({
    fecha: [sumarMeses(this.base, 1) as Date | null, [Validators.required]],
  });

  aplicarAtajo(meses: number): void {
    this.form.controls.fecha.setValue(sumarMeses(this.base, meses));
  }

  confirmar(): void {
    const fecha = this.form.controls.fecha.value;
    if (this.form.invalid || !fecha) {
      this.form.markAllAsTouched();
      return;
    }
    this.dialogRef.close(finDelDiaIso(fecha));
  }

  cancelar(): void {
    this.dialogRef.close();
  }

  private diasDesdeHoy(dias: number): Date {
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + dias);
  }
}
