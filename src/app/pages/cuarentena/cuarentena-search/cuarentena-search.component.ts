import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { PageEvent } from '@angular/material/paginator';
import {
  TranslocoModule,
  TranslocoService,
  provideTranslocoScope,
} from '@jsverse/transloco';
import { filter } from 'rxjs/operators';
import { MaterialModule } from '@shared/material.module';
import {
  PageHeaderComponent,
  BreadcrumbItem,
} from '@shared/components/page-header/page-header.component';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '@shared/components/confirm-dialog/confirm-dialog.component';
import {
  toLocalDayEndIso,
  toLocalDayStartIso,
} from '@shared/utils/date-only.util';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { SearchStateService } from '@core/services/shared/search-state.service';
import { AuthService } from '@core/auth/auth.service';
import { SucursalService } from '../../sucursales/services/sucursal.service';
import { SucursalPermitida } from '../../sucursales/models/sucursal.model';
import { ActaDestruccionDialogComponent } from '../acta-destruccion-dialog/acta-destruccion-dialog.component';
import { cuarentenaErrorKey } from '../cuarentena-error.util';
import {
  ActaDestruccionDatos,
  CuarentenaFilters,
  ESTADOS_CUARENTENA,
  EstadoCuarentena,
  RegistroCuarentena,
  ResolucionCuarentena,
} from '../models/cuarentena.model';
import { CuarentenaService } from '../services/cuarentena.service';

import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';
import { mensajeStockSinRegistro } from '@core/services/shared/stock-sin-registro';

@Component({
  selector: 'app-cuarentena-search',
  standalone: true,
  templateUrl: './cuarentena-search.component.html',
  providers: [provideTranslocoScope('cuarentena')],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    TranslocoModule,
    MaterialModule,
    PageHeaderComponent,
    EmptyStateComponent,
  ],
})
export class CuarentenaSearchComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly service = inject(CuarentenaService);
  private readonly sucursalService = inject(SucursalService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly searchState = inject(SearchStateService);
  private readonly auth = inject(AuthService);

  readonly estadoOpciones = ESTADOS_CUARENTENA;
  readonly sucursales = signal<SucursalPermitida[]>([]);
  readonly showResults = signal(false);
  readonly loading = signal(false);
  readonly resolving = signal(false);
  readonly items = signal<RegistroCuarentena[]>([]);
  readonly totalCount = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);
  readonly seleccion = signal<ReadonlySet<string>>(new Set());

  readonly puedeResolver = computed(() =>
    this.auth.hasPermission('DIGEMID', 'ResolverCuarentena')
  );
  // The destruction record needs a responsible employee picked from the employee list
  readonly puedeDestruir = computed(
    () => this.puedeResolver() && this.auth.hasPermission('Empleados')
  );
  readonly puedeVerStock = computed(() =>
    this.auth.hasPermission('Inventarios')
  );
  readonly displayedColumns = computed(() => [
    ...(this.puedeResolver() ? ['seleccion'] : []),
    'productoNombre',
    'numeroLote',
    'sucursalNombre',
    'cantidadAislada',
    'motivo',
    'origen',
    'estado',
    'fecha',
  ]);

  readonly searchForm = this.fb.group({
    productoNombre: [''],
    numeroLote: [''],
    sucursalId: [null as string | null],
    estado: ['Retenido' as EstadoCuarentena | null],
    esDevolucion: [null as boolean | null],
    fechaInicio: [null as Date | null],
    fechaFin: [null as Date | null],
  });

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.digemid' },
    { label: 'breadcrumbs.cuarentena', isActive: true },
  ];

  private get stateKey(): string {
    return this.router.url.split('?')[0];
  }

  ngOnInit(): void {
    this.sucursalService.getPermitidas().subscribe({
      next: list => this.sucursales.set(list),
      error: () =>
        this.notifier.showError(
          this.transloco.translate('cuarentena.search.sucursales-error')
        ),
    });
    const saved = this.searchState.restore(this.stateKey);
    if (saved) {
      this.searchForm.patchValue(saved.formValues, { emitEvent: false });
      this.pageIndex.set(saved.pageIndex);
      this.pageSize.set(saved.pageSize);
      this.search();
    }
  }

  private currentFilters(): CuarentenaFilters {
    const v = this.searchForm.getRawValue();
    return {
      productoNombre: v.productoNombre?.trim() || undefined,
      numeroLote: v.numeroLote?.trim() || undefined,
      sucursalId: v.sucursalId ?? undefined,
      estadoResolucion: v.estado ?? undefined,
      esDevolucion: v.esDevolucion ?? undefined,
      fechaInicio: toLocalDayStartIso(v.fechaInicio),
      fechaFin: toLocalDayEndIso(v.fechaFin),
    };
  }

  buscar(): void {
    this.pageIndex.set(0);
    this.search();
  }

  private search(): void {
    this.loading.set(true);
    this.seleccion.set(new Set());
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
            formValues: this.searchForm.getRawValue(),
            pageIndex: this.pageIndex(),
            pageSize: this.pageSize(),
          });
        },
        error: () => {
          this.loading.set(false);
          this.notifier.showError(
            this.transloco.translate('cuarentena.search.search-error')
          );
        },
      });
  }

  clear(): void {
    this.searchForm.reset();
    this.showResults.set(false);
    this.items.set([]);
    this.totalCount.set(0);
    this.pageIndex.set(0);
    this.seleccion.set(new Set());
    this.searchState.clear(this.stateKey);
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.search();
  }

  alternar(id: string, marcado: boolean): void {
    const next = new Set(this.seleccion());
    if (marcado) next.add(id);
    else next.delete(id);
    this.seleccion.set(next);
  }

  resolver(resolucion: ResolucionCuarentena): void {
    const ids = [...this.seleccion()];
    if (ids.length === 0) return;

    if (resolucion === 'Destruido') {
      this.dialog
        .open(ActaDestruccionDialogComponent, { width: '600px' })
        .afterClosed()
        .pipe(filter((acta): acta is ActaDestruccionDatos => !!acta))
        .subscribe(acta => this.enviar(ids, resolucion, acta));
      return;
    }

    const clave = resolucion === 'Liberado' ? 'liberar' : 'devolver';
    this.dialog
      .open(ConfirmDialogComponent, {
        width: '420px',
        data: {
          title: this.transloco.translate(`cuarentena.confirm.${clave}-title`),
          message: this.transloco.translate(
            `cuarentena.confirm.${clave}-message`,
            { total: ids.length }
          ),
        } as ConfirmDialogData,
      })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.enviar(ids, resolucion, null));
  }

  private enviar(
    ids: string[],
    resolucion: ResolucionCuarentena,
    acta: ActaDestruccionDatos | null
  ): void {
    this.resolving.set(true);
    this.service.resolver(ids, resolucion, acta).subscribe({
      next: () => {
        this.resolving.set(false);
        this.notifier.showSuccess(
          this.transloco.translate('cuarentena.search.resolve-success')
        );
        this.search();
      },
      error: (err: unknown) => {
        this.resolving.set(false);
        this.notifier.showError(
          mensajeStockSinRegistro(err, this.transloco) ??
            this.transloco.translate(
              cuarentenaErrorKey(err, 'cuarentena.errors.resolver')
            )
        );
      },
    });
  }

  exportar(): void {
    const t = (key: string): string =>
      this.transloco.translate(`cuarentena.${key}`);
    const headers = [
      'colSucursal',
      'colProducto',
      'colLote',
      'colCantidad',
      'colMotivo',
      'colOrigen',
      'colEstado',
      'colFecha',
    ].map(key => t(`table.${key}`));
    const dateFormat =
      this.transloco.getActiveLang() === 'es' ? 'dd/MM/yyyy' : 'MM/dd/yyyy';
    this.service
      .exportar(
        headers,
        dateFormat,
        [t('origen.aislamiento'), t('origen.devolucion')],
        this.estadoOpciones.map(e => t(`estado.${e}`)),
        this.currentFilters()
      )
      .subscribe({
        next: blob => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = t('search.export-filename');
          a.click();
          URL.revokeObjectURL(url);
        },
        error: () => this.notifier.showError(t('search.export-error')),
      });
  }
}
