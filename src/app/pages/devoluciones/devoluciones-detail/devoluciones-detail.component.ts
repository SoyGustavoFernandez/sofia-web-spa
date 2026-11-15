import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { MaterialModule } from '@shared/material.module';
import { PageHeaderComponent, BreadcrumbItem } from '@shared/components/page-header/page-header.component';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { AuthService } from '@core/auth/auth.service';
import { DevolucionConDetalle } from '../models/devolucion.model';
import { DevolucionService } from '../services/devolucion.service';

// A return is a closed record with a credit note already issued, so this screen only shows it
@Component({
  selector: 'app-devoluciones-detail',
  standalone: true,
  templateUrl: './devoluciones-detail.component.html',
  providers: [provideTranslocoScope('devoluciones')],
  imports: [CommonModule, RouterModule, TranslocoModule, MaterialModule, PageHeaderComponent],
})
export class DevolucionesDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(DevolucionService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly auth = inject(AuthService);

  readonly loading = signal(true);
  readonly devolucion = signal<DevolucionConDetalle | null>(null);

  // The sale link needs the Ventas module, so it is a plain text for anyone who cannot open it
  readonly puedeVerVentas = computed(() => this.auth.hasPermission('Ventas'));
  readonly totalDevuelto = computed(() => (this.devolucion()?.lineas ?? []).reduce((suma, linea) => suma + linea.subtotal, 0));

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.puntoVenta' },
    { label: 'breadcrumbs.devoluciones', route: '/devoluciones' },
  ];

  readonly lineasColumns = ['productoNombre', 'numeroLote', 'presentacion', 'cantidadDevuelta', 'precioUnitario', 'subtotal', 'destino'];

  ngOnInit(): void {
    this.load(this.route.snapshot.paramMap.get('id')!);
  }

  private load(id: string): void {
    this.loading.set(true);
    this.service.getById(id).subscribe({
      next: devolucion => {
        this.devolucion.set(devolucion);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notifier.showError(this.transloco.translate('devoluciones.detail.loadError'));
      },
    });
  }

  metodoLabel(metodo: string | null): string {
    return metodo ? this.transloco.translate(`devoluciones.metodo.${metodo}`) : '—';
  }
}
