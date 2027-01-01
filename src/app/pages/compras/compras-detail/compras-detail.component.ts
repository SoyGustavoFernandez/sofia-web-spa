import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { ConfirmDialogComponent, ConfirmDialogData } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { BreadcrumbItem, PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { PermisoDirective } from '@shared/directives/permiso.directive';
import { MaterialModule } from '@shared/material.module';
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { Observable, forkJoin } from 'rxjs';
import { ProveedorService } from '../../proveedores/services/proveedor.service';
import { DevolucionDialogComponent } from '../devolucion-dialog/devolucion-dialog.component';
import { DevolucionProveedor, DevolucionesDeOrden, OrdenCompra, RecibirOrdenRequest } from '../models/compra.model';
import { RecepcionDialogComponent } from '../recepcion-dialog/recepcion-dialog.component';
import { CompraService } from '../services/compra.service';

export interface PrecioCambiado {
  productoId: string;
  costoPorUnidadBase: number;
}

// Invoice costs that differ from what the order expected, expressed per base unit
export function preciosCambiados(orden: OrdenCompra, recepcion: RecibirOrdenRequest): PrecioCambiado[] {
  const cambios = new Map<string, number>();
  for (const recibida of recepcion.lineas) {
    const linea = orden.lineas.find(l => l.id === recibida.detalleId);
    if (!linea || recibida.costoUnitario <= 0 || Math.abs(recibida.costoUnitario - linea.costoUnitario) < 0.0001) continue;
    cambios.set(linea.productoId, Math.round((recibida.costoUnitario / linea.factorUnidadBase) * 10000) / 10000);
  }
  return [...cambios].map(([productoId, costoPorUnidadBase]) => ({ productoId, costoPorUnidadBase }));
}

@Component({
  selector: 'app-compras-detail',
  standalone: true,
  templateUrl: './compras-detail.component.html',
  styleUrl: './compras-detail.component.scss',
  providers: [provideTranslocoScope('compras')],
  imports: [CommonModule, RouterModule, TranslocoModule, MaterialModule, PageHeaderComponent, PermisoDirective],
})
export class ComprasDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(CompraService);
  private readonly proveedorService = inject(ProveedorService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);

  readonly orden = signal<OrdenCompra | null>(null);
  readonly working = signal(false);
  readonly devoluciones = signal<DevolucionesDeOrden | null>(null);
  readonly columnas = ['producto', 'unidad', 'cantidad', 'recibido', 'costo', 'subtotal'];

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.inventario' },
    { label: 'breadcrumbs.compras', route: '/compras' },
  ];

  private id = '';

  ngOnInit(): void {
    this.id = this.route.snapshot.paramMap.get('id')!;
    this.cargar();
  }

  descargarPdf(): void {
    this.service.pdf(this.id).subscribe({
      next: blob => this.guardarArchivo(blob, `${this.orden()?.numero ?? 'orden'}.pdf`),
      error: err => this.notifier.showServerError(err, this.transloco.translate('compras.detail.pdf-error')),
    });
  }

  devolver(): void {
    const devolvibles = this.devoluciones()?.devolvibles.filter(d => d.disponible > 0) ?? [];
    this.dialog
      .open(DevolucionDialogComponent, { data: { ordenId: this.id, devolvibles }, width: '680px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((devuelto?: boolean) => {
        if (devuelto) this.cargar();
      });
  }

  puedeDevolver(): boolean {
    return this.devoluciones()?.devolvibles.some(d => d.disponible > 0) ?? false;
  }

  descargarDevolucion(devolucion: DevolucionProveedor): void {
    this.service.devolucionPdf(devolucion.id).subscribe({
      next: blob => this.guardarArchivo(blob, `devolucion-${this.orden()?.numero ?? ''}.pdf`),
      error: err => this.notifier.showServerError(err, this.transloco.translate('compras.detail.pdf-error')),
    });
  }

  enviar(): void {
    this.confirmar('enviar', () => this.ejecutar('enviar', this.service.enviar(this.id)));
  }

  anular(): void {
    this.confirmar('anular', () => this.ejecutar('anular', this.service.anular(this.id)));
  }

  cerrar(): void {
    this.confirmar('cerrar', () => this.ejecutar('cerrar', this.service.cerrar(this.id)));
  }

  recibir(): void {
    const orden = this.orden()!;
    this.dialog
      .open(RecepcionDialogComponent, { data: orden, width: '900px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((recepcion?: RecibirOrdenRequest) => {
        if (!recepcion) return;
        this.cargar();
        this.ofrecerActualizarPrecios(orden, recepcion);
      });
  }

  // Sales take their cost from the supplier price, so it only changes when someone allowed to do it confirms
  private ofrecerActualizarPrecios(orden: OrdenCompra, recepcion: RecibirOrdenRequest): void {
    const cambios = preciosCambiados(orden, recepcion);
    if (cambios.length === 0 || !this.auth.hasPermission('Proveedores', 'RegistrarPrecioProveedor')) return;
    this.confirmar('precios', () => {
      forkJoin(
        cambios.map(c =>
          this.proveedorService.registrarPrecio({
            proveedorId: orden.proveedorId,
            medicamentoId: c.productoId,
            precioCompra: c.costoPorUnidadBase,
            descuentoPorcentaje: 0,
            leadTimeDias: 0,
            cantidadMinCompra: 1,
          }),
        ),
      ).subscribe({
        next: () => this.notifier.showSuccess(this.transloco.translate('compras.detail.precios-actualizados')),
        error: err => this.notifier.showServerError(err, this.transloco.translate('compras.detail.precios-error')),
      });
    });
  }

  private confirmar(accion: string, alAceptar: () => void): void {
    this.dialog
      .open(ConfirmDialogComponent, {
        data: {
          title: this.transloco.translate(`compras.confirmar.${accion}.titulo`),
          message: this.transloco.translate(`compras.confirmar.${accion}.mensaje`),
        } as ConfirmDialogData,
        width: '420px',
      })
      .afterClosed()
      .subscribe((aceptado?: boolean) => {
        if (aceptado) alAceptar();
      });
  }

  private ejecutar(accion: string, peticion: Observable<void>): void {
    this.working.set(true);
    peticion.subscribe({
      next: () => {
        this.working.set(false);
        this.notifier.showSuccess(this.transloco.translate(`compras.detail.${accion}-ok`));
        this.cargar();
      },
      error: (err: unknown) => {
        this.working.set(false);
        this.notifier.showError(this.transloco.translate(saveErrorKey(err, {}, 'compras.detail.accion-error')));
        this.cargar();
      },
    });
  }

  private guardarArchivo(blob: Blob, nombre: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    a.click();
    URL.revokeObjectURL(url);
  }

  private cargar(): void {
    this.service.getById(this.id).subscribe({
      next: orden => {
        this.orden.set(orden);
        if (orden.recepciones.length) {
          this.service.devoluciones(this.id).subscribe({
            next: devoluciones => this.devoluciones.set(devoluciones),
            error: () => this.devoluciones.set(null),
          });
        }
      },
      error: err => this.notifier.showServerError(err, this.transloco.translate('compras.detail.load-error')),
    });
  }
}
