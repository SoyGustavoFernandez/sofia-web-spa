import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogActions, MatDialogClose, MatDialogContent, MatDialogTitle } from '@angular/material/dialog';
import { AuthService } from '@core/auth/auth.service';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { MaterialModule } from '@shared/material.module';
import { toDateOnly } from '@shared/utils/date-only.util';
import { ReporteDescuentos } from '../models/venta.model';
import { VentaService } from '../services/venta.service';
import { MatDialog } from '@angular/material/dialog';
import { pedirConfirmacion } from '@shared/utils/confirmar.util';

// What each cashier discounted in a period, and the company limit per line
@Component({
  selector: 'app-descuentos-dialog',
  standalone: true,
  templateUrl: './descuentos-dialog.component.html',
  styleUrl: './descuentos-dialog.component.scss',
  providers: [provideTranslocoScope('pos')],
  imports: [CommonModule, ReactiveFormsModule, MatDialogActions, MatDialogClose, MatDialogContent, MatDialogTitle, MaterialModule, TranslocoModule],
})
export class DescuentosDialogComponent implements OnInit {
  private readonly service = inject(VentaService);
  private readonly auth = inject(AuthService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly dialog = inject(MatDialog);

  readonly reporte = signal<ReporteDescuentos | null>(null);
  readonly puedeConfigurar = this.auth.hasPermission('Empresas', 'Actualizar');
  readonly desde = new FormControl<Date | null>(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  readonly hasta = new FormControl<Date | null>(new Date());
  readonly maximo = new FormControl<number | null>(null, [Validators.required, Validators.min(0), Validators.max(100)]);

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    const desde = toDateOnly(this.desde.value);
    const hasta = toDateOnly(this.hasta.value);
    if (!desde || !hasta) return;
    this.service.reporteDescuentos(desde, hasta).subscribe({
      next: reporte => {
        this.reporte.set(reporte);
        this.maximo.setValue(reporte.maximo);
      },
      error: () => this.notifier.showError(this.transloco.translate('pos.descuentos.load-error')),
    });
  }

  guardarMaximo(): void {
    if (this.maximo.invalid) {
      this.maximo.markAsTouched();
      return;
    }
    const maximo = this.maximo.value!;
    pedirConfirmacion(this.dialog, this.transloco.translate('pos.descuentos.confirmar-maximo.titulo'), this.transloco.translate('pos.descuentos.confirmar-maximo.mensaje', { maximo })).subscribe(() => this.aplicarMaximo(maximo));
  }

  private aplicarMaximo(maximo: number): void {
    this.service.guardarDescuentoMaximo(maximo).subscribe({
      next: () => this.notifier.showSuccess(this.transloco.translate('pos.descuentos.maximo-guardado')),
      error: () => this.notifier.showError(this.transloco.translate('pos.descuentos.maximo-error')),
    });
  }
}
