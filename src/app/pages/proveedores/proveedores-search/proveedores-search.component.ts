import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { PageEvent } from '@angular/material/paginator';
import { MaterialModule } from '@shared/material.module';
import { PageHeaderComponent, BreadcrumbItem } from '@shared/components/page-header/page-header.component';
import { RangeSliderFieldComponent } from '@shared/components/range-slider-field/range-slider-field.component';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { SearchStateService } from '@core/services/shared/search-state.service';
import { ProveedorService } from '../services/proveedor.service';
import { ProveedorListItem } from '../models/proveedor.model';
import { PermisoDirective } from '@shared/directives/permiso.directive';
import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';

@Component({
  selector: 'app-proveedores-search',
  standalone: true,
  templateUrl: './proveedores-search.component.html',
  providers: [provideTranslocoScope('proveedores')],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    TranslocoModule,
    MaterialModule,
    PageHeaderComponent,
    RangeSliderFieldComponent,
    PermisoDirective,
    EmptyStateComponent,
  ],
})
export class ProveedoresSearchComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly service = inject(ProveedorService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly searchState = inject(SearchStateService);

  readonly showResults = signal(false);
  // True only when the company has no record at all, which is different from a search without matches
  readonly sinRegistros = signal(false);
  readonly loading = signal(false);
  readonly items = signal<ProveedorListItem[]>([]);
  readonly totalCount = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);

  readonly TASA_MIN = 0;
  readonly TASA_MAX = 100;

  readonly tasaMin = signal(this.TASA_MIN);
  readonly tasaMax = signal(this.TASA_MAX);

  readonly searchForm = this.fb.group({ razonSocial: [''], taxId: [''] });

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.catalogos' },
    { label: 'breadcrumbs.proveedores', isActive: true },
  ];

  readonly displayedColumns = ['razonSocial', 'taxId', 'tasaCumplimiento'];

  private get stateKey(): string {
    return this.router.url.split('?')[0];
  }

  ngOnInit(): void {
    this.comprobarSiHayRegistros();
    const saved = this.searchState.restore(this.stateKey);
    if (saved) {
      this.searchForm.patchValue(saved.formValues);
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


  search(): void {
    this.loading.set(true);
    const { razonSocial, taxId } = this.searchForm.value;
    this.service
      .search({
        razonSocial: razonSocial ?? undefined,
        taxId: taxId ?? undefined,
        tasaCumplimientoDesde: this.tasaMin() !== this.TASA_MIN ? this.tasaMin() : undefined,
        tasaCumplimientoHasta: this.tasaMax() !== this.TASA_MAX ? this.tasaMax() : undefined,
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
          this.notifier.showError(this.transloco.translate('proveedores.search.search-error'));
        },
      });
  }

  clear(): void {
    this.searchForm.reset();
    this.tasaMin.set(this.TASA_MIN);
    this.tasaMax.set(this.TASA_MAX);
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
    this.router.navigate(['/proveedores/nueva']);
  }

  exportar(): void {
    const t = (key: string) => this.transloco.translate(key, {}, 'proveedores');
    const headers = [
      t('table.razonSocial'),
      t('table.taxId'),
      t('table.tasaCumplimiento'),
    ];
    const { razonSocial, taxId } = this.searchForm.value;
    const filters = {
      razonSocial: razonSocial ?? undefined,
      taxId: taxId ?? undefined,
      tasaCumplimientoDesde: this.tasaMin() !== this.TASA_MIN ? this.tasaMin() : undefined,
      tasaCumplimientoHasta: this.tasaMax() !== this.TASA_MAX ? this.tasaMax() : undefined,
    };
    this.service.exportar(headers, filters).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = this.transloco.translate('proveedores.search.export-filename');
        a.click();
        URL.revokeObjectURL(url);
      },
      error: err => this.notifier.showServerError(err, this.transloco.translate('proveedores.search.search-error')),
    });
  }
}
