import {
  Component,
  DestroyRef,
  ElementRef,
  Inject,
  OnInit,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { exhaustMap, map, take, takeWhile, timer } from 'rxjs';
import { CommonModule } from '@angular/common';
import {
  MatDialogRef,
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogContent,
  MatDialogTitle,
} from '@angular/material/dialog';
import {
  TranslocoModule,
  TranslocoService,
  provideTranslocoScope,
} from '@jsverse/transloco';
import { MaterialModule } from '@shared/material.module';
import { ComprobanteDto, estadoComprobanteKey } from '../../models/venta.model';
import { tipoDocumentoKey } from '@shared/utils/tipo-documento.util';
import { ReceiptPrintService } from '../../services/receipt-print.service';
import { PermisoDirective } from '@shared/directives/permiso.directive';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { TipoComprobante } from '../../../series-fiscales/models/serie-fiscal.model';
import {
  FORMATO_IMPRESION_DEFAULT,
  FormatoImpresion,
} from '../../../sucursales/models/sucursal.model';
import {
  EstadoEnvioSunat,
  SunatEstadoComprobante,
  SunatEstadoVenta,
} from '../../models/sunat.model';
import { FileOutputService } from '../../services/file-output.service';
import { SunatService } from '../../services/sunat.service';

const NUMERO_CLIENTE_EVENTUAL = '00000000';

export const SUNAT_CONSULTA_MS = 3000;
export const SUNAT_MAX_CONSULTAS = 15;

// A comprobante in any of these states must not be handed to the customer
const ESTADOS_NO_IMPRIMIBLES: readonly EstadoEnvioSunat[] = [
  EstadoEnvioSunat.Rechazado,
  EstadoEnvioSunat.Fallido,
  EstadoEnvioSunat.BajaEnCurso,
  EstadoEnvioSunat.DadoDeBaja,
];

// 'ticket' is a company without electronic billing; 'noDisponible' falls back to the provisional ticket
export type FaseImpresion =
  'consultando' | 'ticket' | 'esperando' | 'electronico' | 'noDisponible';

export interface ComprobanteDialogLinea {
  productoNombre: string;
  numeroLote: string;
  cantidad: number;
  precioUnitario: number;
  presentacionDescripcion?: string | null;
  cantidadEnPresentacion?: number | null;
}

export interface ComprobanteDialogPago {
  metodo: string;
  monto: number;
}

export interface ComprobanteDialogData {
  ventaId?: string;
  comprobante: ComprobanteDto | null;
  total: number;
  subtotal: number;
  igv: number;
  metodosPago: string;
  detalles: ComprobanteDialogLinea[];
  pagos: ComprobanteDialogPago[];
  vuelto: number;
  // Total saved by line discounts, printed only when there were any
  descuento?: number;
  clienteNombre: string;
  cajeroNombre: string | null;
  fecha: Date;
}

@Component({
  selector: 'app-comprobante-dialog',
  standalone: true,
  templateUrl: './comprobante-dialog.component.html',
  styleUrl: './comprobante-dialog.component.scss',
  providers: [provideTranslocoScope('pos')],
  imports: [
    CommonModule,
    MatDialogActions,
    MatDialogContent,
    MatDialogTitle,
    MaterialModule,
    TranslocoModule,
    PermisoDirective,
  ],
})
export class ComprobanteDialogComponent implements OnInit {
  private readonly sunat = inject(SunatService);
  private readonly files = inject(FileOutputService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly transloco = inject(TranslocoService);
  private readonly receiptPrint = inject(ReceiptPrintService);
  private readonly receipt = viewChild<ElementRef<HTMLElement>>('receipt');

  constructor(
    public dialogRef: MatDialogRef<ComprobanteDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: ComprobanteDialogData
  ) {}

  readonly fase = signal<FaseImpresion>('ticket');
  readonly electronico = signal<SunatEstadoComprobante | null>(null);
  readonly imprimiendo = signal(false);
  private formato: FormatoImpresion = FORMATO_IMPRESION_DEFAULT;

  // SOFIA sends in the background, so the electronic document shows up a few seconds after the sale
  ngOnInit(): void {
    const ventaId = this.data.ventaId;
    if (!ventaId || !this.data.comprobante) return;

    this.fase.set('consultando');
    timer(0, SUNAT_CONSULTA_MS)
      .pipe(
        take(SUNAT_MAX_CONSULTAS),
        exhaustMap(() => this.sunat.estadoVenta(ventaId)),
        map(estado => this.evaluar(estado)),
        takeWhile(fase => fase === 'esperando', true),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: fase => this.fase.set(fase),
        error: () => this.fase.set('ticket'),
        complete: () => {
          if (this.fase() === 'esperando') this.fase.set('noDisponible');
        },
      });
  }

  private evaluar(estado: SunatEstadoVenta): FaseImpresion {
    const comprobante = estado.comprobantes.find(
      c =>
        c.tipoComprobante === TipoComprobante.Boleta ||
        c.tipoComprobante === TipoComprobante.Factura
    );
    if (
      !comprobante ||
      (!estado.facturacionHabilitada && comprobante.estadoEnvio === null)
    )
      return 'ticket';

    this.electronico.set(comprobante);
    this.formato = estado.formatoImpresion;
    if (
      comprobante.estadoEnvio !== null &&
      ESTADOS_NO_IMPRIMIBLES.includes(comprobante.estadoEnvio)
    )
      return 'noDisponible';
    if (comprobante.documentoDisponible) return 'electronico';
    return estado.facturacionHabilitada ? 'esperando' : 'noDisponible';
  }

  estadoSunatLabel(): string {
    const envio = this.electronico()?.estadoEnvio;
    if (envio === null || envio === undefined)
      return this.estadoLabel(this.data.comprobante?.estadoAceptacion ?? '');
    return this.transloco.translate(
      `pos.sunat.estado.${EstadoEnvioSunat[envio]}`
    );
  }

  estadoLabel(estado: string): string {
    const key = estadoComprobanteKey(estado);
    return key ? this.transloco.translate(key) : estado;
  }

  // Customer document as printed on the receipt (e.g. "DNI 45781236"); the anonymous customer has none
  clienteDocumento(): string | null {
    const c = this.data.comprobante;
    if (!c || c.clienteNumeroDocumento === NUMERO_CLIENTE_EVENTUAL) return null;
    const key =
      c.clienteTipoDocumento !== '-'
        ? tipoDocumentoKey(c.clienteTipoDocumento)
        : null;
    return key
      ? `${this.transloco.translate(key)} ${c.clienteNumeroDocumento}`
      : c.clienteNumeroDocumento;
  }

  // A line sold by presentation prints its presentation quantity and price (e.g. "1 × Caja (10)"), the rest prints base units
  esPorPresentacion(linea: ComprobanteDialogLinea): boolean {
    return !!linea.presentacionDescripcion && !!linea.cantidadEnPresentacion;
  }

  precioPresentacion(linea: ComprobanteDialogLinea): number {
    return (
      (linea.cantidad * linea.precioUnitario) /
      (linea.cantidadEnPresentacion || 1)
    );
  }

  nuevaVenta(): void {
    this.dialogRef.close('nueva');
  }

  volverPOS(): void {
    this.dialogRef.close('volver');
  }

  imprimir(): void {
    const comprobante = this.electronico();
    if (this.fase() !== 'electronico' || !comprobante) {
      this.imprimirTicket();
      return;
    }

    this.imprimiendo.set(true);
    this.sunat.pdf(comprobante.comprobanteId, this.formato).subscribe({
      next: blob => {
        this.imprimiendo.set(false);
        this.files.print(blob);
      },
      error: () => {
        this.imprimiendo.set(false);
        this.fase.set('noDisponible');
        this.notifier.showError(
          this.transloco.translate('pos.sunat.archivoError')
        );
      },
    });
  }

  imprimirTicket(): void {
    const receipt = this.receipt();
    if (receipt) this.receiptPrint.print(receipt.nativeElement);
  }
}
