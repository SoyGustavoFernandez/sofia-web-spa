import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';
import { AuthService } from '@core/auth/auth.service';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { MaterialModule } from '@shared/material.module';
import { toDateOnly } from '@shared/utils/date-only.util';
import { CuentaDetalle, METODOS_PAGO, Pago } from '../models/cuenta-por-pagar.model';
import { CuentaPorPagarService } from '../services/cuenta-por-pagar.service';
import { MatDialog } from '@angular/material/dialog';
import { pedirConfirmacion } from '@shared/utils/confirmar.util';

// The payments of one debt: register a new one or void a wrong one
@Component({
  selector: 'app-pago-dialog',
  standalone: true,
  templateUrl: './pago-dialog.component.html',
  styleUrl: './pago-dialog.component.scss',
  providers: [provideTranslocoScope('cuentasPorPagar')],
  imports: [CommonModule, ReactiveFormsModule, MatDialogActions, MatDialogContent, MatDialogTitle, MaterialModule, TranslocoModule],
})
export class PagoDialogComponent implements OnInit {
  private readonly service = inject(CuentaPorPagarService);
  private readonly auth = inject(AuthService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly dialog = inject(MatDialog);
  private readonly dialogRef = inject(MatDialogRef<PagoDialogComponent, boolean>);
  private readonly cuentaId = inject<string>(MAT_DIALOG_DATA);

  readonly detalle = signal<CuentaDetalle | null>(null);
  readonly saving = signal(false);
  readonly metodos = METODOS_PAGO;
  readonly hoy = new Date();
  readonly puedePagar = this.auth.hasPermission('CuentasPorPagar', 'RegistrarPago');
  readonly puedeAnular = this.auth.hasPermission('CuentasPorPagar', 'AnularPago');
  private cambiado = false;

  readonly form = new FormGroup({
    monto: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]),
    fecha: new FormControl<Date | null>(new Date(), Validators.required),
    metodo: new FormControl(0, { nonNullable: true }),
    referencia: new FormControl('', { nonNullable: true, validators: Validators.maxLength(100) }),
    deCaja: new FormControl(true, { nonNullable: true }),
  });

  ngOnInit(): void {
    this.cargar();
  }

  // Cash is the first method of the list
  esEfectivo(): boolean {
    return this.form.controls.metodo.value === 0;
  }

  // Only today's cash can come out of the drawer the user has open
  puedeSalirDeCaja(): boolean {
    return this.efectivoCaja() !== null && toDateOnly(this.form.controls.fecha.value) === toDateOnly(new Date());
  }

  efectivoCaja(): number | null {
    return this.detalle()?.efectivoCaja ?? null;
  }

  // The drawer cannot give more cash than it holds
  faltaEfectivo(): boolean {
    const { monto, deCaja } = this.form.getRawValue();
    return deCaja && this.esEfectivo() && this.puedeSalirDeCaja() && (monto ?? 0) > (this.efectivoCaja() ?? 0);
  }

  pagar(): void {
    const saldo = this.detalle()?.cuenta.saldo ?? 0;
    const { monto, fecha, metodo, referencia, deCaja } = this.form.getRawValue();
    if (monto !== null && monto > saldo) this.form.controls.monto.setErrors({ max: true });
    const dia = toDateOnly(fecha);
    if (this.form.invalid || monto === null || !dia || this.faltaEfectivo()) {
      this.form.markAllAsTouched();
      return;
    }
    const detalle = { monto: monto.toFixed(2), metodo: this.transloco.translate(`cuentasPorPagar.metodos.${this.metodos[metodo]}`) };
    pedirConfirmacion(this.dialog, this.transloco.translate('cuentasPorPagar.confirmar.pagar.titulo'), this.transloco.translate('cuentasPorPagar.confirmar.pagar.mensaje', detalle)).subscribe(() => this.registrar(monto, dia, metodo, referencia, deCaja));
  }

  private registrar(monto: number, dia: string, metodo: number, referencia: string, deCaja: boolean): void {
    this.saving.set(true);
    this.service.pagar(this.cuentaId, { monto, fecha: dia, metodo, referencia: referencia || null, descontarDeCaja: deCaja && this.esEfectivo() && this.puedeSalirDeCaja() }).subscribe({
      next: () => this.terminado('cuentasPorPagar.pago.guardado'),
      error: () => {
        this.fallo('cuentasPorPagar.pago.error');
        this.cargar();
      },
    });
  }

  anular(pago: Pago): void {
    pedirConfirmacion(this.dialog, this.transloco.translate('cuentasPorPagar.confirmar.anular.titulo'), this.transloco.translate('cuentasPorPagar.confirmar.anular.mensaje', { monto: pago.monto.toFixed(2) })).subscribe(() => this.anularConfirmado(pago));
  }

  private anularConfirmado(pago: Pago): void {
    this.saving.set(true);
    this.service.anularPago(this.cuentaId, pago.id).subscribe({
      next: () => this.terminado('cuentasPorPagar.pago.anulado-ok'),
      error: () => this.fallo('cuentasPorPagar.pago.anular-error'),
    });
  }

  cerrar(): void {
    this.dialogRef.close(this.cambiado);
  }

  private terminado(key: string): void {
    this.saving.set(false);
    this.cambiado = true;
    this.notifier.showSuccess(this.transloco.translate(key));
    this.form.reset({ monto: null, fecha: new Date(), metodo: 0, referencia: '', deCaja: true });
    this.cargar();
  }

  private fallo(key: string): void {
    this.saving.set(false);
    this.notifier.showError(this.transloco.translate(key));
  }

  private cargar(): void {
    this.service.getById(this.cuentaId).subscribe({
      next: detalle => this.detalle.set(detalle),
      error: () => this.fallo('cuentasPorPagar.load-error'),
    });
  }
}
