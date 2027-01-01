import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { Observable, of, switchMap } from 'rxjs';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { MaterialModule } from '@shared/material.module';
import { toLocalMidnightIso } from '@shared/utils/date-only.util';
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { MedicamentoService } from '../../medicamentos/services/medicamento.service';
import { PaginatedList, UnidadMedidaListItem } from '../../unidades-medida/models/unidad-medida.model';
import { UnidadMedidaService } from '../../unidades-medida/services/unidad-medida.service';
import { OnboardingService } from './services/onboarding.service';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

const PRODUCTO_ERROR_KEYS: Record<string, string> = {
  'Medicamento.CodigoNacional.Duplicado': 'primerosPasos.producto.errors.codigoDuplicado',
  'UnidadMedida.NotFound': 'primerosPasos.producto.errors.unidadNoExiste',
  'LoteInventario.FechaCaducidad': 'primerosPasos.producto.errors.caducidadPasada',
  'Onboarding.SoloAdministrador': 'primerosPasos.producto.errors.soloAdministrador',
};

const UNIDADES = { pageNumber: 1, pageSize: 100 };

// Registers a sellable product in one form: product, laboratory, batch and stock of the user's branch
@Component({
  selector: 'app-primer-producto-dialog',
  standalone: true,
  templateUrl: './primer-producto-dialog.component.html',
  styleUrl: './primer-producto-dialog.component.scss',
  providers: [provideTranslocoScope('primerosPasos')],
  imports: [ConfirmarDirective, ReactiveFormsModule, MatDialogActions, MatDialogContent, MatDialogTitle, MaterialModule, TranslocoModule],
})
export class PrimerProductoDialogComponent implements OnInit {
  private readonly service = inject(OnboardingService);
  private readonly unidadService = inject(UnidadMedidaService);
  private readonly medicamentoService = inject(MedicamentoService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  readonly dialogRef = inject(MatDialogRef<PrimerProductoDialogComponent>);

  readonly saving = signal(false);
  readonly unidades = signal<UnidadMedidaListItem[]>([]);
  // The position of each label is the backend value of the sale condition
  readonly condiciones = signal<string[]>([]);
  readonly hoy = new Date();

  readonly form = inject(FormBuilder).group({
    nombreComercial: ['', [Validators.required, Validators.maxLength(150)]],
    codigoNacional: ['', [Validators.required, Validators.maxLength(50)]],
    laboratorioNombre: ['', [Validators.required, Validators.maxLength(150)]],
    unidadBaseId: ['', Validators.required],
    condicionVenta: [0, Validators.required],
    precioVentaBase: [null as number | null, [Validators.required, Validators.min(0.01)]],
    numeroLote: ['', [Validators.required, Validators.maxLength(100)]],
    fechaCaducidad: [null as Date | null, Validators.required],
    cantidad: [null as number | null, [Validators.required, Validators.min(0.01)]],
  });

  ngOnInit(): void {
    this.medicamentoService.getCondicionesVenta().subscribe({
      next: labels => this.condiciones.set(labels),
      error: () => this.avisarCargaFallida(),
    });

    this.cargarUnidades().subscribe({
      next: lista => {
        this.unidades.set(lista.items);
        this.form.patchValue({ unidadBaseId: lista.items.find(u => u.codigo === 'UND')?.id ?? lista.items[0]?.id ?? '' });
      },
      error: () => this.avisarCargaFallida(),
    });
  }

  guardar(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const v = this.form.getRawValue();
    this.saving.set(true);
    this.service
      .registrarPrimerProducto({
        nombreComercial: v.nombreComercial!.trim(),
        codigoNacional: v.codigoNacional!.trim(),
        laboratorioNombre: v.laboratorioNombre!.trim(),
        unidadBaseId: v.unidadBaseId!,
        condicionVenta: v.condicionVenta!,
        precioVentaBase: v.precioVentaBase!,
        numeroLote: v.numeroLote!.trim(),
        fechaCaducidad: toLocalMidnightIso(v.fechaCaducidad)!,
        cantidad: v.cantidad!,
      })
      .subscribe({
        next: () => {
          this.notifier.showSuccess(this.transloco.translate('primerosPasos.producto.success'));
          this.dialogRef.close(true);
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.notifier.showError(this.transloco.translate(saveErrorKey(err, PRODUCTO_ERROR_KEYS, 'primerosPasos.producto.errors.guardar')));
        },
      });
  }

  // Companies created before the basic units existed get them on first use
  private cargarUnidades(): Observable<PaginatedList<UnidadMedidaListItem>> {
    return this.unidadService.search(UNIDADES).pipe(
      switchMap(lista =>
        lista.items.length
          ? of(lista)
          : this.service.crearUnidadesBasicas().pipe(switchMap(() => this.unidadService.search(UNIDADES))),
      ),
    );
  }

  private avisarCargaFallida(): void {
    this.notifier.showError(this.transloco.translate('primerosPasos.producto.errors.cargar'));
  }
}
