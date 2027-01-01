import { Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { Observable, catchError, debounceTime, distinctUntilChanged, filter, of, switchMap } from 'rxjs';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { MaterialModule } from '@shared/material.module';
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { OnboardingService } from '../../../dashboard/primeros-pasos/services/onboarding.service';
import { DigemidCatalogoListItem } from '../../../digemid-catalogo/models/digemid-catalogo.model';
import { DigemidCatalogoService } from '../../../digemid-catalogo/services/digemid-catalogo.service';
import { MedicamentoService } from '../../../medicamentos/services/medicamento.service';
import { PaginatedList, UnidadMedidaListItem } from '../../../unidades-medida/models/unidad-medida.model';
import { UnidadMedidaService } from '../../../unidades-medida/services/unidad-medida.service';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

export interface ProductoNuevoDialogData {
  nombre: string;
}

export interface ProductoNuevo {
  id: string;
  nombre: string;
}

const ERROR_KEYS: Record<string, string> = {
  'Venta.Lote.ControladoRequiereLote': 'productoNuevo.errors.controlado',
  'Venta.Lote.YaControlaStock': 'productoNuevo.errors.yaControlaStock',
  'Venta.SinPrecio': 'productoNuevo.errors.sinPrecio',
};

const UNIDADES = { pageNumber: 1, pageSize: 100 };
// Only over-the-counter and simple-prescription products can be sold without a registered lot
const CONDICIONES_PERMITIDAS = 2;

// Makes a product sellable from the point of sale, taking its data from the DIGEMID catalog
@Component({
  selector: 'app-producto-nuevo-dialog',
  standalone: true,
  templateUrl: './producto-nuevo-dialog.component.html',
  providers: [provideTranslocoScope('pos')],
  imports: [ConfirmarDirective, ReactiveFormsModule, MatDialogActions, MatDialogContent, MatDialogTitle, MaterialModule, TranslocoModule],
})
export class ProductoNuevoDialogComponent implements OnInit {
  private readonly service = inject(OnboardingService);
  private readonly catalogo = inject(DigemidCatalogoService);
  private readonly unidadService = inject(UnidadMedidaService);
  private readonly medicamentoService = inject(MedicamentoService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly data = inject<ProductoNuevoDialogData>(MAT_DIALOG_DATA);
  readonly dialogRef = inject(MatDialogRef<ProductoNuevoDialogComponent, ProductoNuevo>);

  readonly saving = signal(false);
  readonly sugerencias = signal<DigemidCatalogoListItem[]>([]);
  readonly unidades = signal<UnidadMedidaListItem[]>([]);
  // The position of each label is the backend value of the sale condition
  readonly condiciones = signal<string[]>([]);

  readonly form = inject(FormBuilder).group({
    nombreComercial: ['', [Validators.required, Validators.maxLength(150)]],
    codigoNacional: ['', Validators.maxLength(50)],
    laboratorioNombre: ['', [Validators.required, Validators.maxLength(150)]],
    unidadBaseId: ['', Validators.required],
    // No default: the pharmacist states how each product may be sold
    condicionVenta: [null as number | null, Validators.required],
    precioVentaBase: [null as number | null, [Validators.required, Validators.min(0.01)]],
  });

  constructor() {
    this.form.controls.nombreComercial.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        filter((term): term is string => typeof term === 'string'),
        switchMap(term => this.buscar(term)),
        takeUntilDestroyed(),
      )
      .subscribe(items => this.sugerencias.set(items));
  }

  ngOnInit(): void {
    this.medicamentoService.getCondicionesVenta().subscribe({
      next: labels => this.condiciones.set(labels.slice(0, CONDICIONES_PERMITIDAS)),
      error: () => this.avisarCargaFallida(),
    });
    this.cargarUnidades().subscribe({
      next: lista => {
        this.unidades.set(lista.items);
        this.form.patchValue({ unidadBaseId: lista.items.find(u => u.codigo === 'UND')?.id ?? lista.items[0]?.id ?? '' });
      },
      error: () => this.avisarCargaFallida(),
    });
    this.form.controls.nombreComercial.setValue(this.data.nombre);
  }

  elegir(item: DigemidCatalogoListItem): void {
    this.form.patchValue(
      {
        nombreComercial: [item.nomProd, item.concent].filter(Boolean).join(' ').slice(0, 150),
        codigoNacional: item.codProd,
        laboratorioNombre: (item.titular ?? '').slice(0, 150),
      },
      { emitEvent: false },
    );
    this.sugerencias.set([]);
  }

  guardar(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const v = this.form.getRawValue();
    const nombre = v.nombreComercial!.trim();
    this.saving.set(true);
    this.service
      .registrarProductoSinStock({
        nombreComercial: nombre,
        // Products outside the catalog still need a unique code
        codigoNacional: v.codigoNacional?.trim() || `VR-${Date.now()}`,
        laboratorioNombre: v.laboratorioNombre!.trim(),
        unidadBaseId: v.unidadBaseId!,
        condicionVenta: v.condicionVenta!,
        precioVentaBase: v.precioVentaBase!,
      })
      .subscribe({
        next: id => this.dialogRef.close({ id, nombre }),
        error: (err: unknown) => {
          this.saving.set(false);
          this.notifier.showError(this.transloco.translate(`pos.${saveErrorKey(err, ERROR_KEYS, 'productoNuevo.errors.guardar')}`));
        },
      });
  }

  // The catalog only helps to fill the form, so a failed lookup leaves it usable
  private buscar(term: string): Observable<DigemidCatalogoListItem[]> {
    if (term.trim().length < 3) return of([]);
    return this.catalogo.search({ nomProd: term.trim(), pageNumber: 1, pageSize: 10 }).pipe(
      switchMap(lista => of(lista.items)),
      catchError(() => of([])),
    );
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
    this.notifier.showError(this.transloco.translate('pos.productoNuevo.errors.cargar'));
  }
}
