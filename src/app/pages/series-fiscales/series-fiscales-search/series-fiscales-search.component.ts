import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { PageEvent } from '@angular/material/paginator';
import { MaterialModule } from '@shared/material.module';
import { PageHeaderComponent, BreadcrumbItem } from '@shared/components/page-header/page-header.component';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { SearchStateService } from '@core/services/shared/search-state.service';
import { SerieFiscalService } from '../services/serie-fiscal.service';
import {
  ESTADOS_SERIE,
  EstadoSerie,
  SerieFiscal,
  SerieFiscalFilters,
  TIPOS_CONFIGURABLES,
  TipoComprobante,
} from '../models/serie-fiscal.model';
import { SucursalService } from '../../sucursales/services/sucursal.service';
import { SucursalListItem } from '../../sucursales/models/sucursal.model';
import { PermisoDirective } from '@shared/directives/permiso.directive';
import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';

@Component({
  selector: 'app-series-fiscales-search',
  standalone: true,
  templateUrl: './series-fiscales-search.component.html',
  providers: [provideTranslocoScope('series-fiscales')],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    TranslocoModule,
    MaterialModule,
    PageHeaderComponent,
    PermisoDirective,
    EmptyStateComponent,
  ],
})
export class SeriesFiscalesSearchComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly service = inject(SerieFiscalService);
  private readonly sucursalService = inject(SucursalService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly searchState = inject(SearchStateService);

  readonly tipos = TIPOS_CONFIGURABLES;
  readonly estados = ESTADOS_SERIE;
  readonly tipoName = (tipo: TipoComprobante): string => TipoComprobante[tipo];

  readonly showResults = signal(false);
  // True only when the company has no record at all, which is different from a search without matches
  readonly sinRegistros = signal(false);
  readonly loading = signal(false);
  readonly items = signal<SerieFiscal[]>([]);
  readonly totalCount = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);
  readonly sucursales = signal<SucursalListItem[]>([]);

  readonly searchForm = this.fb.group({
    sucursalId: [null as string | null],
    tipoComprobante: [null as TipoComprobante | null],
    estadoSerie: [null as EstadoSerie | null],
    prefijoSerie: [''],
  });

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.sunat' },
    { label: 'breadcrumbs.seriesFiscales', isActive: true },
  ];

  readonly displayedColumns = ['prefijoSerie', 'tipoComprobante', 'sucursalNombre', 'correlativoActual', 'estadoSerie'];

  private get stateKey(): string {
    return this.router.url.split('?')[0];
  }

  ngOnInit(): void {
    this.comprobarSiHayRegistros();
    this.sucursalService.search({ pageNumber: 1, pageSize: 1000 }).subscribe({
      next: result => this.sucursales.set(result.items),
      error: () => this.notifier.showError(this.transloco.translate('seriesFiscales.search.sucursales-error')),
    });

    const saved = this.searchState.restore(this.stateKey);
    if (saved) {
      this.searchForm.patchValue(saved.formValues, { emitEvent: false });
      this.pageIndex.set(saved.pageIndex);
      this.pageSize.set(saved.pageSize);
      this.search();
    }
  }

  private currentFilters(): SerieFiscalFilters {
    const v = this.searchForm.value;
    return {
      sucursalId: v.sucursalId ?? undefined,
      tipoComprobante: v.tipoComprobante ?? undefined,
      estadoSerie: v.estadoSerie ?? undefined,
      prefijoSerie: v.prefijoSerie?.trim().toUpperCase() || undefined,
    };
  }
  // A failed check only hides the invitation: searching still reports its own errors
  private comprobarSiHayRegistros(): void {
    this.service.search({ pageNumber: 1, pageSize: 1 }).subscribe({
      next: result => this.sinRegistros.set(result.totalCount === 0),
      error: () => undefined,
    });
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
          if (result.totalCount > 0) this.sinRegistros.set(false);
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
          this.notifier.showError(this.transloco.translate('seriesFiscales.search.search-error'));
        },
      });
  }

  clear(): void {
    this.searchForm.reset();
    this.showResults.set(false);
    this.items.set([]);
    this.totalCount.set(0);
    this.pageIndex.set(0);
    this.searchState.clear(this.stateKey);
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.search();
  }

  goToNew(): void {
    this.router.navigate(['/series-fiscales/nueva']);
  }

  exportar(): void {
    const t = (key: string): string => this.transloco.translate(key, {}, 'series-fiscales');
    const tipoLabels: Record<string, string> = {};
    for (const tipo of this.tipos) tipoLabels[this.tipoName(tipo)] = t(`tipos.${this.tipoName(tipo)}`);
    const estadoLabels: Record<string, string> = {};
    for (const estado of this.estados) estadoLabels[estado] = t(`estados.${estado}`);

    this.service
      .exportar({
        headers: [
          t('table.prefijoSerie'),
          t('table.tipoComprobante'),
          t('table.sucursal'),
          t('table.correlativoActual'),
          t('table.estadoSerie'),
          t('table.createdAt'),
        ],
        dateFormat: this.transloco.getActiveLang() === 'es' ? 'dd/MM/yyyy' : 'MM/dd/yyyy',
        tipoLabels,
        estadoLabels,
        ...this.currentFilters(),
      })
      .subscribe({
        next: blob => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = this.transloco.translate('seriesFiscales.search.export-filename');
          a.click();
          URL.revokeObjectURL(url);
        },
        error: () => this.notifier.showError(this.transloco.translate('seriesFiscales.search.export-error')),
      });
  }
}
