import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { PageEvent } from '@angular/material/paginator';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { SearchStateService } from '@core/services/shared/search-state.service';
import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';
import { BreadcrumbItem, PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { RangeSliderFieldComponent } from '@shared/components/range-slider-field/range-slider-field.component';
import { PermisoDirective } from '@shared/directives/permiso.directive';
import { MaterialModule } from '@shared/material.module';
import { ServicioCatalogo, ServicioCatalogoFilters } from '../models/servicio-catalogo.model';
import { ServicioCatalogoService } from '../services/servicio-catalogo.service';

@Component({
  selector: 'app-catalogo-servicios-search',
  standalone: true,
  templateUrl: './catalogo-servicios-search.component.html',
  providers: [provideTranslocoScope('catalogo-servicios')],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    TranslocoModule,
    MaterialModule,
    PageHeaderComponent,
    PermisoDirective,
    EmptyStateComponent,
    RangeSliderFieldComponent,
  ],
})
export class CatalogoServiciosSearchComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly service = inject(ServicioCatalogoService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly searchState = inject(SearchStateService);

  // The slider covers the usual prices; its ends mean no limit
  readonly PRECIO_MIN = 0;
  readonly PRECIO_MAX = 200;

  readonly showResults = signal(false);
  readonly sinRegistros = signal(false);
  readonly loading = signal(false);
  readonly items = signal<ServicioCatalogo[]>([]);
  readonly totalCount = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);
  readonly precioMin = signal(this.PRECIO_MIN);
  readonly precioMax = signal(this.PRECIO_MAX);

  readonly searchForm = this.fb.group({ nombre: [''] });

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.catalogos' },
    { label: 'breadcrumbs.catalogoServicios', isActive: true },
  ];

  readonly displayedColumns = ['nombre', 'precio'];

  private get stateKey(): string {
    return this.router.url.split('?')[0];
  }

  ngOnInit(): void {
    this.comprobarSiHayRegistros();
    const saved = this.searchState.restore(this.stateKey);
    if (saved) {
      this.searchForm.patchValue(saved.formValues);
      this.precioMin.set((saved.formValues['precioMin'] as number) ?? this.PRECIO_MIN);
      this.precioMax.set((saved.formValues['precioMax'] as number) ?? this.PRECIO_MAX);
      this.pageIndex.set(saved.pageIndex);
      this.pageSize.set(saved.pageSize);
      this.search();
    }
  }

  // A failed check only hides the invitation: searching still reports its own errors
  private comprobarSiHayRegistros(): void {
    this.service.search({ pageNumber: 1, pageSize: 1 }).subscribe({
      next: result => this.sinRegistros.set(result.totalCount === 0),
      error: () => undefined,
    });
  }

  private filtros(): ServicioCatalogoFilters {
    const { nombre } = this.searchForm.value;
    return {
      nombre: nombre || undefined,
      precioMin: this.precioMin() !== this.PRECIO_MIN ? this.precioMin() : undefined,
      precioMax: this.precioMax() !== this.PRECIO_MAX ? this.precioMax() : undefined,
    };
  }

  search(): void {
    this.loading.set(true);
    this.service.search({ ...this.filtros(), pageNumber: this.pageIndex() + 1, pageSize: this.pageSize() }).subscribe({
      next: result => {
        this.items.set(result.items);
        this.totalCount.set(result.totalCount);
        if (result.totalCount > 0) this.sinRegistros.set(false);
        this.showResults.set(true);
        this.loading.set(false);
        this.searchState.save(this.stateKey, {
          formValues: { ...this.searchForm.getRawValue(), precioMin: this.precioMin(), precioMax: this.precioMax() },
          pageIndex: this.pageIndex(),
          pageSize: this.pageSize(),
        });
      },
      error: () => {
        this.loading.set(false);
        this.notifier.showError(this.transloco.translate('catalogoServicios.search.search-error'));
      },
    });
  }

  clear(): void {
    this.searchForm.reset();
    this.precioMin.set(this.PRECIO_MIN);
    this.precioMax.set(this.PRECIO_MAX);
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
    void this.router.navigate(['/catalogo-servicios/nueva']);
  }

  exportar(): void {
    const t = (key: string): string => this.transloco.translate(`catalogoServicios.${key}`);
    const headers = [t('fields.nombre'), t('fields.precio')];
    this.service.exportar(headers, this.filtros()).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = t('search.export-filename');
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.notifier.showError(t('search.search-error')),
    });
  }
}
