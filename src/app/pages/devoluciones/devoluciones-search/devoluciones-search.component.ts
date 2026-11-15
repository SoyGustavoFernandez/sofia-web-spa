import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { PageEvent } from '@angular/material/paginator';
import { MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap } from 'rxjs/operators';
import { MaterialModule } from '@shared/material.module';
import { toLocalDayEndIso, toLocalDayStartIso } from '@shared/utils/date-only.util';
import { PageHeaderComponent, BreadcrumbItem } from '@shared/components/page-header/page-header.component';
import { RangeSliderFieldComponent } from '@shared/components/range-slider-field/range-slider-field.component';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { SearchStateService } from '@core/services/shared/search-state.service';
import { AuthService } from '@core/auth/auth.service';
import { DestinoDevolucion, MetodoPago } from '../../pos/models/venta.model';
import { EmpleadoService } from '../../empleados/services/empleado.service';
import { Empleado } from '../../empleados/models/empleado.model';
import { Devolucion, DevolucionExportFilters, MOTIVOS_DEVOLUCION } from '../models/devolucion.model';
import { DevolucionService } from '../services/devolucion.service';

@Component({
  selector: 'app-devoluciones-search',
  standalone: true,
  templateUrl: './devoluciones-search.component.html',
  providers: [provideTranslocoScope('devoluciones')],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    TranslocoModule,
    MaterialModule,
    PageHeaderComponent,
    RangeSliderFieldComponent,
  ],
})
export class DevolucionesSearchComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly service = inject(DevolucionService);
  private readonly empleadoService = inject(EmpleadoService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly searchState = inject(SearchStateService);
  private readonly auth = inject(AuthService);

  // The refunded amount slider; reaching its top end means no upper bound, since a refund can exceed it
  readonly MONTO_MIN = 0;
  readonly MONTO_MAX = 1000;
  readonly MONTO_STEP = 10;

  readonly MetodoPago = MetodoPago;
  readonly DestinoDevolucion = DestinoDevolucion;
  readonly metodoOpciones = [MetodoPago.Efectivo, MetodoPago.YapePlin, MetodoPago.Tarjeta, MetodoPago.Transferencia];
  readonly destinoOpciones = [DestinoDevolucion.Reingreso_Venta, DestinoDevolucion.Cuarentena_DIGEMID];
  readonly motivoOpciones = MOTIVOS_DEVOLUCION;

  readonly showResults = signal(false);
  readonly loading = signal(false);
  readonly items = signal<Devolucion[]>([]);
  readonly totalCount = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);
  readonly empleadoOptions = signal<Empleado[]>([]);
  readonly montoMin = signal(this.MONTO_MIN);
  readonly montoMax = signal(this.MONTO_MAX);
  private selectedEmpleadoId: string | undefined;

  // The sale link needs the Ventas module, so it is a plain text for anyone who cannot open it
  readonly puedeVerVentas = computed(() => this.auth.hasPermission('Ventas'));

  readonly searchForm = this.fb.group({
    numeroNotaCredito: [''],
    empleadoNombre: [''],
    motivo: [null as string | null],
    fechaInicio: [null as Date | null],
    fechaFin: [null as Date | null],
    metodoReembolso: [null as MetodoPago | null],
    destino: [null as DestinoDevolucion | null],
  });

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.puntoVenta' },
    { label: 'breadcrumbs.devoluciones', isActive: true },
  ];

  readonly displayedColumns = [
    'numeroNotaCredito',
    'codigoVenta',
    'fechaDevolucion',
    'clienteNombre',
    'empleadoAutorizaNombre',
    'sucursalNombre',
    'motivo',
    'montoReembolsado',
    'metodoReembolso',
  ];

  constructor() {
    this.searchForm.controls.empleadoNombre.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap(term => {
          if (!term || typeof term !== 'string') return of({ items: [] as Empleado[] });
          this.selectedEmpleadoId = undefined;
          return this.empleadoService.search({ nombres: term, pageNumber: 1, pageSize: 20 });
        }),
        takeUntilDestroyed(),
      )
      .subscribe(result => this.empleadoOptions.set(result.items));
  }

  private get stateKey(): string {
    return this.router.url.split('?')[0];
  }

  ngOnInit(): void {
    const saved = this.searchState.restore(this.stateKey);
    if (saved) {
      this.searchForm.patchValue(saved.formValues, { emitEvent: false });
      this.selectedEmpleadoId = saved.formValues['_empleadoId'] as string | undefined;
      this.montoMin.set((saved.formValues['_montoMin'] as number | undefined) ?? this.MONTO_MIN);
      this.montoMax.set((saved.formValues['_montoMax'] as number | undefined) ?? this.MONTO_MAX);
      this.pageIndex.set(saved.pageIndex);
      this.pageSize.set(saved.pageSize);
      this.search();
    }
  }

  displayEmpleado = (e: Empleado | string | null): string => (e && typeof e === 'object' ? e.nombre_Completo : (e ?? ''));

  onEmpleadoSelected(event: MatAutocompleteSelectedEvent): void {
    this.selectedEmpleadoId = (event.option.value as Empleado).id;
  }

  metodoLabel(metodo: string | null): string {
    return metodo ? this.transloco.translate(`devoluciones.metodo.${metodo}`) : '—';
  }


  private currentFilters(): DevolucionExportFilters {
    const v = this.searchForm.value;
    return {
      fechaInicio: toLocalDayStartIso(v.fechaInicio),
      fechaFin: toLocalDayEndIso(v.fechaFin),
      metodoReembolso: v.metodoReembolso ?? undefined,
      destino: v.destino ?? undefined,
      motivoSunatCatalogo: v.motivo || undefined,
      numeroNotaCredito: v.numeroNotaCredito?.trim() || undefined,
      empleadoAutorizaId: this.selectedEmpleadoId,
      montoMin: this.montoMin() !== this.MONTO_MIN ? this.montoMin() : undefined,
      montoMax: this.montoMax() !== this.MONTO_MAX ? this.montoMax() : undefined,
    };
  }

  search(): void {
    this.loading.set(true);
    this.service
      .search({
        ...this.currentFilters(),
        pageNumber: this.pageIndex() + 1,
        pageSize: this.pageSize(),
      })
      .subscribe({
        next: result => {
          this.items.set(result.items);
          this.totalCount.set(result.totalCount);
          this.showResults.set(true);
          this.loading.set(false);
          this.searchState.save(this.stateKey, {
            formValues: {
              ...this.searchForm.getRawValue(),
              _empleadoId: this.selectedEmpleadoId,
              _montoMin: this.montoMin(),
              _montoMax: this.montoMax(),
            },
            pageIndex: this.pageIndex(),
            pageSize: this.pageSize(),
          });
        },
        error: () => {
          this.loading.set(false);
          this.notifier.showError(this.transloco.translate('devoluciones.search.searchError'));
        },
      });
  }

  clear(): void {
    this.searchForm.reset();
    this.showResults.set(false);
    this.items.set([]);
    this.totalCount.set(0);
    this.pageIndex.set(0);
    this.empleadoOptions.set([]);
    this.selectedEmpleadoId = undefined;
    this.montoMin.set(this.MONTO_MIN);
    this.montoMax.set(this.MONTO_MAX);
    this.searchState.clear(this.stateKey);
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.search();
  }

  exportar(): void {
    const t = (key: string): string => this.transloco.translate(`devoluciones.table.${key}`);
    const headers = [
      t('colNotaCredito'),
      t('colVenta'),
      t('colFecha'),
      t('colCliente'),
      t('colAutoriza'),
      t('colSucursal'),
      t('colMotivo'),
      t('colMontoNotaCredito'),
      t('colMontoReembolsado'),
      t('colMetodo'),
    ];
    const dateFormat = this.transloco.getActiveLang() === 'es' ? 'dd/MM/yyyy' : 'MM/dd/yyyy';
    this.service.exportar(headers, dateFormat, this.currentFilters()).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = this.transloco.translate('devoluciones.search.exportFilename');
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.notifier.showError(this.transloco.translate('devoluciones.search.exportError')),
    });
  }
}
