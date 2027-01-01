import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { RouterModule } from '@angular/router';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { BreadcrumbItem, PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { PermisoDirective } from '@shared/directives/permiso.directive';
import { MaterialModule } from '@shared/material.module';
import { ESTADOS_ORDEN, OrdenCompraResumen } from '../models/compra.model';
import { CompraService } from '../services/compra.service';

@Component({
  selector: 'app-compras-search',
  standalone: true,
  templateUrl: './compras-search.component.html',
  styleUrl: './compras-search.component.scss',
  providers: [provideTranslocoScope('compras')],
  imports: [CommonModule, RouterModule, TranslocoModule, MaterialModule, PageHeaderComponent, PermisoDirective],
})
export class ComprasSearchComponent implements OnInit {
  private readonly service = inject(CompraService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);

  readonly estados = ESTADOS_ORDEN;
  readonly estado = signal('');
  readonly loading = signal(false);
  readonly items = signal<OrdenCompraResumen[]>([]);
  readonly totalCount = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);
  readonly displayedColumns = ['numero', 'estado', 'proveedor', 'fecha', 'entrega', 'total'];

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.inventario' },
    { label: 'breadcrumbs.compras', isActive: true },
  ];

  ngOnInit(): void {
    this.cargar();
  }

  filtrar(estado: string): void {
    this.estado.set(estado);
    this.pageIndex.set(0);
    this.cargar();
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.cargar();
  }

  private cargar(): void {
    this.loading.set(true);
    this.service.search({ estado: this.estado(), pageNumber: this.pageIndex() + 1, pageSize: this.pageSize() }).subscribe({
      next: result => {
        this.items.set(result.items);
        this.totalCount.set(result.totalCount);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.notifier.showServerError(err, this.transloco.translate('compras.search.error'));
      },
    });
  }
}
