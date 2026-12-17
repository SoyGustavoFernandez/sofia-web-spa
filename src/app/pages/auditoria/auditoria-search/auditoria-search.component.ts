import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import {
  TranslocoModule,
  TranslocoService,
  provideTranslocoScope,
} from '@jsverse/transloco';
import { PageEvent } from '@angular/material/paginator';
import { MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap } from 'rxjs/operators';
import { MaterialModule } from '@shared/material.module';
import {
  toLocalDayEndIso,
  toLocalDayStartIso,
} from '@shared/utils/date-only.util';
import {
  PageHeaderComponent,
  BreadcrumbItem,
} from '@shared/components/page-header/page-header.component';
import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { SearchStateService } from '@core/services/shared/search-state.service';
import { AuditoriaService } from '../services/auditoria.service';
import { AuditoriaEvento, AuditoriaFilters } from '../models/auditoria.model';
import { EmpleadoService } from '../../empleados/services/empleado.service';
import { Empleado } from '../../empleados/models/empleado.model';

@Component({
  selector: 'app-auditoria-search',
  standalone: true,
  templateUrl: './auditoria-search.component.html',
  providers: [provideTranslocoScope('auditoria')],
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
export class AuditoriaSearchComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly service = inject(AuditoriaService);
  private readonly empleadoService = inject(EmpleadoService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly searchState = inject(SearchStateService);

  readonly showResults = signal(false);
  readonly loading = signal(false);
  readonly items = signal<AuditoriaEvento[]>([]);
  readonly totalCount = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);
  readonly tiposAccion = signal<string[]>([]);
  readonly empleadoOptions = signal<Empleado[]>([]);
  private selectedEmpleadoId: string | undefined;

  readonly searchForm = this.fb.group({
    fechaInicio: [null as Date | null],
    fechaFin: [null as Date | null],
    tipoAccion: [null as string | null],
    empleadoNombre: [''],
  });

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.sistema' },
    { label: 'breadcrumbs.auditoria', isActive: true },
  ];

  readonly displayedColumns = [
    'fechaHoraEvento',
    'tipoAccion',
    'empleadoNombre',
    'tablaAfectada',
    'direccionIp',
  ];

  constructor() {
    this.searchForm.controls.empleadoNombre.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap(term => {
          // A picked option arrives as an object and must keep its id
          if (typeof term !== 'string') return of({ items: [] as Empleado[] });
          this.selectedEmpleadoId = undefined;
          if (!term) return of({ items: [] as Empleado[] });
          return this.empleadoService.search({
            nombres: term,
            pageNumber: 1,
            pageSize: 20,
          });
        }),
        takeUntilDestroyed()
      )
      .subscribe(result => this.empleadoOptions.set(result.items));
  }

  private get stateKey(): string {
    return this.router.url.split('?')[0];
  }

  ngOnInit(): void {
    this.service.getTiposAccion().subscribe({
      next: tipos => this.tiposAccion.set(tipos),
      error: () =>
        this.notifier.showError(
          this.transloco.translate('auditoria.search.tipos-error')
        ),
    });

    const saved = this.searchState.restore(this.stateKey);
    if (saved) {
      this.searchForm.patchValue(saved.formValues, { emitEvent: false });
      this.selectedEmpleadoId = saved.formValues['_empleadoId'] as
        string | undefined;
      this.pageIndex.set(saved.pageIndex);
      this.pageSize.set(saved.pageSize);
      this.search();
    }
  }

  displayEmpleado = (e: Empleado | string | null): string =>
    e && typeof e === 'object' ? e.nombre_Completo : (e ?? '');

  onEmpleadoSelected(event: MatAutocompleteSelectedEvent): void {
    this.selectedEmpleadoId = (event.option.value as Empleado).id;
  }

  accionLabel(tipo: string): string {
    const key = `auditoria.acciones.${tipo}`;
    const label = this.transloco.translate(key);
    return label === key ? tipo : label;
  }

  private currentFilters(): AuditoriaFilters {
    const v = this.searchForm.value;
    return {
      fechaInicio: toLocalDayStartIso(v.fechaInicio),
      fechaFin: toLocalDayEndIso(v.fechaFin),
      tipoAccion: v.tipoAccion ?? undefined,
      empleadoId: this.selectedEmpleadoId,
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
            },
            pageIndex: this.pageIndex(),
            pageSize: this.pageSize(),
          });
        },
        error: () => {
          this.loading.set(false);
          this.notifier.showError(
            this.transloco.translate('auditoria.search.search-error')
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
    this.empleadoOptions.set([]);
    this.selectedEmpleadoId = undefined;
    this.searchState.clear(this.stateKey);
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.search();
  }

  exportar(): void {
    const t = (key: string): string =>
      this.transloco.translate(key, {}, 'auditoria');
    const accionLabels: Record<string, string> = {};
    for (const tipo of this.tiposAccion())
      accionLabels[tipo] = this.accionLabel(tipo);

    this.service
      .exportar({
        headers: [
          t('table.fechaHoraEvento'),
          t('table.empleado'),
          t('table.tipoAccion'),
          t('table.tablaAfectada'),
          t('table.registroIdAfectado'),
          t('table.direccionIp'),
        ],
        dateFormat:
          this.transloco.getActiveLang() === 'es' ? 'dd/MM/yyyy' : 'MM/dd/yyyy',
        accionLabels,
        ...this.currentFilters(),
      })
      .subscribe({
        next: blob => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = this.transloco.translate(
            'auditoria.search.export-filename'
          );
          a.click();
          URL.revokeObjectURL(url);
        },
        error: () =>
          this.notifier.showError(
            this.transloco.translate('auditoria.search.export-error')
          ),
      });
  }
}
