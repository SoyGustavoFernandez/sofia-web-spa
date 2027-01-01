import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { PageEvent } from '@angular/material/paginator';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { BreadcrumbItem, PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { MaterialModule } from '@shared/material.module';
import { CuentaPorPagar, ResumenPorPagar } from '../models/cuenta-por-pagar.model';
import { PagoDialogComponent } from '../pago-dialog/pago-dialog.component';
import { CuentaPorPagarService } from '../services/cuenta-por-pagar.service';

@Component({
  selector: 'app-cuentas-search',
  standalone: true,
  templateUrl: './cuentas-search.component.html',
  styleUrl: './cuentas-search.component.scss',
  providers: [provideTranslocoScope('cuentasPorPagar')],
  imports: [CommonModule, TranslocoModule, MaterialModule, PageHeaderComponent],
})
export class CuentasSearchComponent implements OnInit {
  private readonly service = inject(CuentaPorPagarService);
  private readonly dialog = inject(MatDialog);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);

  readonly filtros = ['pendientes', 'vencidas', 'por-vencer', 'pagadas', 'todas'];
  readonly filtro = signal('pendientes');
  readonly proveedorId = signal('');
  readonly resumen = signal<ResumenPorPagar | null>(null);
  readonly items = signal<CuentaPorPagar[]>([]);
  readonly totalCount = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);
  readonly loading = signal(false);
  readonly columnas = ['proveedor', 'vence', 'saldo', 'estado', 'monto', 'accion'];

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.inventario' },
    { label: 'breadcrumbs.cuentasPorPagar', isActive: true },
  ];

  ngOnInit(): void {
    this.recargar();
  }

  filtrar(filtro: string): void {
    this.filtro.set(filtro);
    this.pageIndex.set(0);
    this.cargar();
  }

  filtrarProveedor(id: string): void {
    this.proveedorId.set(id);
    this.pageIndex.set(0);
    this.cargar();
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.cargar();
  }

  abrir(cuenta: CuentaPorPagar): void {
    this.dialog
      .open(PagoDialogComponent, { data: cuenta.id, width: '640px', maxWidth: '95vw' })
      .afterClosed()
      // Escape and a click outside close without a result, so the balance is read again however it closed
      .subscribe(() => this.recargar());
  }

  private recargar(): void {
    this.service.resumen().subscribe({ next: r => this.resumen.set(r), error: () => this.resumen.set(null) });
    this.cargar();
  }

  private cargar(): void {
    this.loading.set(true);
    const filtro = this.filtro() === 'todas' ? undefined : this.filtro();
    this.service
      .search({ filtro, proveedorId: this.proveedorId() || undefined, pageNumber: this.pageIndex() + 1, pageSize: this.pageSize() })
      .subscribe({
        next: result => {
          this.items.set(result.items);
          this.totalCount.set(result.totalCount);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.notifier.showError(this.transloco.translate('cuentasPorPagar.load-error'));
        },
      });
  }
}
