import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import {
  TranslocoModule,
  TranslocoService,
  provideTranslocoScope,
} from '@jsverse/transloco';
import { MatDialog } from '@angular/material/dialog';
import { MaterialModule } from '@shared/material.module';
import {
  PageHeaderComponent,
  BreadcrumbItem,
} from '@shared/components/page-header/page-header.component';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { AuthService } from '@core/auth/auth.service';
import { VentaService } from '../services/venta.service';
import {
  VentaConDetalle,
  EstadoVenta,
  estadoComprobanteKey,
} from '../models/venta.model';
import { AnularVentaDialogComponent } from '../dialogs/anular-venta-dialog/anular-venta-dialog.component';
import {
  DevolverVentaDialogComponent,
  DevolverVentaDialogData,
  cantidadDevolvible,
} from '../dialogs/devolver-venta-dialog/devolver-venta-dialog.component';
import { calcularVuelto } from '../utils/vuelto.util';
import {
  ComprobanteDialogComponent,
  ComprobanteDialogData,
} from '../dialogs/comprobante-dialog/comprobante-dialog.component';
import { VentaSunatComponent } from './venta-sunat/venta-sunat.component';

// Backend void-rule codes that have a specific message instead of the generic void error
const ANULAR_ERROR_KEYS: Record<string, string> = {
  'Venta.Anular.ConDevoluciones': 'pos.ventasDetail.anularConDevoluciones',
  'Venta.Anular.SinSesionAbierta': 'pos.ventasDetail.anularSinSesionAbierta',
  'Concurrency.Conflict': 'errors.concurrencyConflict',
};
import { mensajeStockSinRegistro } from '@core/services/shared/stock-sin-registro';

@Component({
  selector: 'app-venta-detail',
  standalone: true,
  templateUrl: './venta-detail.component.html',
  styleUrl: './venta-detail.component.scss',
  providers: [provideTranslocoScope('pos')],
  imports: [
    CommonModule,
    RouterModule,
    TranslocoModule,
    MaterialModule,
    PageHeaderComponent,
    VentaSunatComponent,
  ],
})
export class VentaDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(VentaService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly dialog = inject(MatDialog);
  private readonly auth = inject(AuthService);

  readonly loading = signal(true);
  readonly anulando = signal(false);
  readonly venta = signal<VentaConDetalle | null>(null);
  readonly documentoSunatImprimible = signal(false);

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.puntoVenta' },
    { label: 'breadcrumbs.ventas', route: '/pos' },
  ];

  readonly detallesColumns = [
    'productoNombre',
    'numeroLote',
    'cantidad',
    'cantidadDevuelta',
    'precioUnitario',
    'subtotal',
  ];
  readonly pagosColumns = [
    'metodoPago',
    'montoPagado',
    'referenciaOperacion',
    'fechaPago',
  ];
  readonly devolucionesColumns = [
    'numeroNotaCredito',
    'fecha',
    'montoReembolsado',
    'metodoReembolso',
  ];

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id')!;
    this.load(id);
  }

  private load(id: string): void {
    this.loading.set(true);
    this.documentoSunatImprimible.set(false);
    this.service.getById(id).subscribe({
      next: venta => {
        this.venta.set(venta);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notifier.showError(
          this.transloco.translate('pos.ventasDetail.loadError')
        );
      },
    });
  }

  estadoLabel(estado: string): string {
    return this.transloco.translate(`pos.estado.${estado}`);
  }

  private static readonly METODO_PAGO_KEYS: Record<string, string> = {
    Efectivo: 'efectivo',
    YapePlin: 'yapePlin',
    Tarjeta: 'tarjeta',
    Transferencia: 'transferencia',
  };

  metodoPagoLabel(metodo: string): string {
    const key = VentaDetailComponent.METODO_PAGO_KEYS[metodo] ?? metodo;
    return this.transloco.translate(`pos.checkout.${key}`);
  }

  // The returns screen has its own module, so the credit note number is a plain text for anyone who cannot open it
  puedeVerDevoluciones(): boolean {
    return this.auth.hasPermission('Devoluciones', 'Leer');
  }

  puedeAnular(): boolean {
    const estado = this.venta()?.estado;
    const anulable =
      estado === EstadoVenta[EstadoVenta.Completada] ||
      estado === EstadoVenta[EstadoVenta.Pendiente];
    // A sale with returns can no longer be voided (Venta.Anular.ConDevoluciones)
    const sinDevoluciones = (this.venta()?.devoluciones.length ?? 0) === 0;
    return (
      anulable && sinDevoluciones && this.auth.hasPermission('Ventas', 'Anular')
    );
  }

  // Charging a pending sale reopens the POS (Ventas:Crear) and completes it (Ventas:Actualizar)
  puedeCobrar(): boolean {
    const pendiente =
      this.venta()?.estado === EstadoVenta[EstadoVenta.Pendiente];
    return (
      pendiente &&
      this.auth.hasPermission('Ventas', 'Crear') &&
      this.auth.hasPermission('Ventas', 'Actualizar')
    );
  }

  cobrar(): void {
    this.router.navigate(['/pos/nueva'], {
      queryParams: { continuar: this.venta()!.id },
    });
  }

  estadoComprobanteLabel(estado: string): string {
    const key = estadoComprobanteKey(estado);
    return key ? this.transloco.translate(key) : estado;
  }

  // A voided sale's receipt is no longer valid, so it is not offered for reprint
  puedeReimprimir(): boolean {
    const v = this.venta();
    return !!v?.comprobante && v.estado !== EstadoVenta[EstadoVenta.Anulada];
  }

  // The covered amount is not part of the sale detail, so the change is computed against the full total
  vueltoVenta(v: VentaConDetalle): number {
    return calcularVuelto(
      v.total,
      v.pagos.map(p => p.montoPagado)
    );
  }

  reimprimirComprobante(): void {
    const v = this.venta()!;
    const total = v.total;
    const subtotal = total / 1.18;
    const igv = total - subtotal;
    const data: ComprobanteDialogData = {
      ventaId: v.id,
      comprobante: v.comprobante,
      total,
      subtotal,
      igv,
      metodosPago: v.pagos
        .map(p => this.metodoPagoLabel(p.metodoPago))
        .join(', '),
      descuento: v.detalles.reduce((total, d) => total + (d.precioLista ? (d.precioLista - d.precioUnitario) * d.cantidad : 0), 0),
      detalles: [
        ...v.detalles.map(d => ({
          productoNombre: d.productoNombre,
          numeroLote: d.numeroLote,
          cantidad: d.cantidad,
          precioUnitario: d.precioUnitario,
          presentacionDescripcion: d.presentacionDescripcion,
          cantidadEnPresentacion: d.cantidadEnPresentacion,
        })),
        ...(v.servicios ?? []).map(s => ({
          productoNombre: s.servicioNombre,
          numeroLote: '',
          cantidad: 1,
          precioUnitario: s.precio,
        })),
      ],
      pagos: v.pagos.map(p => ({
        metodo: this.metodoPagoLabel(p.metodoPago),
        monto: p.montoPagado,
      })),
      vuelto: this.vueltoVenta(v),
      // A factura is addressed to the company, not to the patient
      clienteNombre:
        (v.comprobante?.tipo === 'Factura'
          ? v.comprobante.clienteNombre
          : null) ??
        (v.clienteId ? v.clienteNombre : null) ??
        this.transloco.translate('pos.checkout.clienteEventual'),
      cajeroNombre: v.empleadoNombre,
      fecha: new Date(v.fechaHora),
    };
    const ref = this.dialog.open(ComprobanteDialogComponent, {
      width: '500px',
      data,
    });
    ref.afterClosed().subscribe((action: string | undefined) => {
      if (action === 'nueva') {
        this.router.navigate(['/pos/nueva']);
      } else if (action === 'volver') {
        this.router.navigate(['/pos']);
      }
    });
  }

  // Only an issued, completed sale with units left to take back can be returned, by a user allowed to process returns
  puedeDevolver(): boolean {
    const v = this.venta();
    if (
      !v ||
      v.estado !== EstadoVenta[EstadoVenta.Completada] ||
      !v.comprobante
    ) {
      return false;
    }
    return (
      v.detalles.some(d => cantidadDevolvible(d) > 0) &&
      this.auth.hasPermission('Devoluciones', 'ProcesarDevolucion')
    );
  }

  devolver(): void {
    const data: DevolverVentaDialogData = { venta: this.venta()! };
    const ref = this.dialog.open(DevolverVentaDialogComponent, {
      width: '900px',
      maxWidth: '95vw',
      data,
    });
    ref.afterClosed().subscribe((devuelta: boolean | undefined) => {
      if (devuelta) {
        this.load(this.venta()!.id);
      }
    });
  }

  anular(): void {
    const ref = this.dialog.open(AnularVentaDialogComponent, {
      width: '450px',
    });
    ref.afterClosed().subscribe((motivo: string | null) => {
      if (!motivo) {
        return;
      }
      this.anulando.set(true);
      this.service.anular(this.venta()!.id, motivo).subscribe({
        next: () => {
          this.anulando.set(false);
          this.notifier.showSuccess(
            this.transloco.translate('pos.ventasDetail.anularSuccess')
          );
          this.load(this.venta()!.id);
        },
        error: (err: unknown) => {
          this.anulando.set(false);
          const code: unknown =
            err instanceof HttpErrorResponse ? err.error?.code : undefined;
          const key =
            typeof code === 'string' ? ANULAR_ERROR_KEYS[code] : undefined;
          this.notifier.showError(
            mensajeStockSinRegistro(err, this.transloco) ?? this.transloco.translate(key ?? 'pos.ventasDetail.anularError')
          );
        },
      });
    });
  }
}
