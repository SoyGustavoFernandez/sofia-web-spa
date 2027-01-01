import { CommonModule } from '@angular/common';
import {
  Component,
  OnInit,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  TranslocoModule,
  TranslocoService,
  provideTranslocoScope,
} from '@jsverse/transloco';
import { MatDialog } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { MaterialModule } from '@shared/material.module';
import { problemCode, sunatErrorKey } from '@shared/utils/sunat-error.util';
import { TipoComprobante } from '../../../series-fiscales/models/serie-fiscal.model';
import {
  FORMATOS_IMPRESION,
  FORMATO_IMPRESION_DEFAULT,
  FormatoImpresion,
} from '../../../sucursales/models/sucursal.model';
import { ReemitirComprobanteDialogComponent } from '../../dialogs/reemitir-comprobante-dialog/reemitir-comprobante-dialog.component';
import {
  EstadoEnvioSunat,
  SunatArchivo,
  SunatClienteCorregido,
  SunatComprobanteReemitido,
  SunatEstadoComprobante,
  SunatEstadoVenta,
} from '../../models/sunat.model';
import { FileOutputService } from '../../services/file-output.service';
import { SunatService } from '../../services/sunat.service';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

const ESTADO_ICONOS: Record<EstadoEnvioSunat, string> = {
  [EstadoEnvioSunat.Pendiente]: 'schedule',
  [EstadoEnvioSunat.EnProceso]: 'sync',
  [EstadoEnvioSunat.Aceptado]: 'check_circle',
  [EstadoEnvioSunat.Observado]: 'info',
  [EstadoEnvioSunat.Rechazado]: 'cancel',
  [EstadoEnvioSunat.Fallido]: 'error_outline',
  [EstadoEnvioSunat.BajaEnCurso]: 'sync',
  [EstadoEnvioSunat.DadoDeBaja]: 'block',
};

// Accepted comprobantes keep their last code, which is no longer a problem to report
const ESTADOS_SIN_PROBLEMA: readonly EstadoEnvioSunat[] = [
  EstadoEnvioSunat.Aceptado,
  EstadoEnvioSunat.Observado,
  EstadoEnvioSunat.DadoDeBaja,
];

const TIPO_KEYS: Partial<Record<TipoComprobante, string>> = {
  [TipoComprobante.Factura]: 'factura',
  [TipoComprobante.Boleta]: 'boleta',
  [TipoComprobante.NotaCredito]: 'notaCredito',
};

const EXTENSIONES: Record<SunatArchivo, string> = { xml: 'xml', cdr: 'zip' };

@Component({
  selector: 'app-venta-sunat',
  standalone: true,
  templateUrl: './venta-sunat.component.html',
  styleUrl: './venta-sunat.component.scss',
  providers: [provideTranslocoScope('pos')],
  imports: [ConfirmarDirective, CommonModule, MaterialModule, TranslocoModule],
})
export class VentaSunatComponent implements OnInit {
  private readonly service = inject(SunatService);
  private readonly files = inject(FileOutputService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);

  readonly ventaId = input.required<string>();
  // True while this section offers to print the sale's own electronic document
  readonly documentoImprimible = output<boolean>();
  // A new document was issued, so the sale may show another number
  readonly comprobanteEmitido = output<void>();

  readonly estado = signal<SunatEstadoVenta | null>(null);
  readonly cargando = signal(false);
  readonly errorCarga = signal(false);
  readonly ocupado = signal(false);
  readonly formato = signal<FormatoImpresion>(FORMATO_IMPRESION_DEFAULT);

  readonly formatos = FORMATOS_IMPRESION;

  ngOnInit(): void {
    this.cargar(true);
  }

  cargar(inicial = false): void {
    this.cargando.set(true);
    this.service.estadoVenta(this.ventaId()).subscribe({
      next: estado => {
        this.estado.set(estado);
        // The branch format is only the starting choice: a refresh keeps what the user picked
        if (inicial) this.formato.set(estado.formatoImpresion);
        this.errorCarga.set(false);
        this.cargando.set(false);
        this.documentoImprimible.emit(this.ofreceDocumentoDeVenta(estado));
      },
      error: () => {
        this.documentoImprimible.emit(false);
        this.errorCarga.set(true);
        this.cargando.set(false);
      },
    });
  }

  // Companies without electronic billing and nothing ever sent keep the sale screen as it was
  visible(estado: SunatEstadoVenta): boolean {
    return (
      estado.comprobantes.length > 0 &&
      (estado.facturacionHabilitada ||
        estado.comprobantes.some(c => c.estadoEnvio !== null))
    );
  }

  // Credit notes do not count, and a rejected or failed document is no substitute for the ticket
  private ofreceDocumentoDeVenta(estado: SunatEstadoVenta): boolean {
    return (
      this.visible(estado) &&
      estado.comprobantes.some(
        c =>
          (c.tipoComprobante === TipoComprobante.Boleta ||
            c.tipoComprobante === TipoComprobante.Factura) &&
          c.documentoDisponible &&
          c.estadoEnvio !== EstadoEnvioSunat.Rechazado &&
          c.estadoEnvio !== EstadoEnvioSunat.Fallido
      )
    );
  }

  tipoKey(c: SunatEstadoComprobante): string {
    const key =
      c.tipoComprobante === null ? null : TIPO_KEYS[c.tipoComprobante];
    return `sunat.tipo.${key ?? 'comprobante'}`;
  }

  estadoKey(c: SunatEstadoComprobante): string {
    return c.estadoEnvio === null
      ? 'sunat.estado.sinEnviar'
      : `sunat.estado.${EstadoEnvioSunat[c.estadoEnvio]}`;
  }

  icono(c: SunatEstadoComprobante): string {
    return c.estadoEnvio === null
      ? 'remove_circle_outline'
      : ESTADO_ICONOS[c.estadoEnvio];
  }

  // Translated reason of a delivery that has not gone through, or the raw code of the billing API
  problema(c: SunatEstadoComprobante): string | null {
    if (!c.ultimoCodigo) return null;
    if (
      c.estadoEnvio !== null &&
      ESTADOS_SIN_PROBLEMA.includes(c.estadoEnvio)
    ) {
      return null;
    }
    const key = sunatErrorKey(c.ultimoCodigo);
    return key ? this.transloco.translate(key) : c.ultimoCodigo;
  }

  puedeReintentar(c: SunatEstadoComprobante): boolean {
    return c.puedeReintentar && this.auth.hasPermission('Ventas', 'Actualizar');
  }

  puedeReemitir(c: SunatEstadoComprobante): boolean {
    return c.puedeReemitir && this.auth.hasPermission('Ventas', 'Actualizar');
  }

  puedeEmitirNota(c: SunatEstadoComprobante): boolean {
    return (
      c.puedeEmitirNotaAnulacion &&
      this.auth.hasPermission('Ventas', 'Actualizar')
    );
  }

  // A credit note keeps its customer, so it only needs the confirmation of its button
  esNota(c: SunatEstadoComprobante): boolean {
    return c.tipoComprobante === TipoComprobante.NotaCredito;
  }

  corregirYReemitir(c: SunatEstadoComprobante): void {
    this.dialog
      .open<
        ReemitirComprobanteDialogComponent,
        SunatEstadoComprobante,
        SunatClienteCorregido | null
      >(ReemitirComprobanteDialogComponent, {
        data: c,
        width: '480px',
        maxWidth: '95vw',
      })
      .afterClosed()
      .subscribe(cliente => {
        if (cliente) this.reemitir(c, cliente);
      });
  }

  reemitir(
    c: SunatEstadoComprobante,
    cliente: SunatClienteCorregido | null = null
  ): void {
    this.emitir(this.service.reemitir(c.comprobanteId, cliente));
  }

  emitirNotaAnulacion(c: SunatEstadoComprobante): void {
    this.emitir(this.service.notaAnulacion(c.comprobanteId));
  }

  imprimir(c: SunatEstadoComprobante): void {
    this.pedirArchivo(this.service.pdf(c.comprobanteId, this.formato()), blob =>
      this.files.print(blob)
    );
  }

  descargarPdf(c: SunatEstadoComprobante): void {
    const formato = this.formato();
    this.pedirArchivo(this.service.pdf(c.comprobanteId, formato), blob =>
      this.files.download(blob, `${c.numeroCompleto}-${formato}.pdf`)
    );
  }

  descargar(c: SunatEstadoComprobante, tipo: SunatArchivo): void {
    const prefijo = tipo === 'cdr' ? 'R-' : '';
    this.pedirArchivo(this.service.archivo(c.comprobanteId, tipo), blob =>
      this.files.download(
        blob,
        `${prefijo}${c.numeroCompleto}.${EXTENSIONES[tipo]}`
      )
    );
  }

  reintentar(c: SunatEstadoComprobante): void {
    this.ocupado.set(true);
    this.service.reintentar(c.comprobanteId).subscribe({
      next: () => {
        this.ocupado.set(false);
        this.notifier.showSuccess(
          this.transloco.translate('pos.sunat.reintentoOk')
        );
        this.cargar();
      },
      error: (err: unknown) => {
        this.ocupado.set(false);
        void this.mostrarError(err, 'pos.sunat.reintentoError');
        this.cargar();
      },
    });
  }

  private emitir(peticion: Observable<SunatComprobanteReemitido>): void {
    this.ocupado.set(true);
    peticion.subscribe({
      next: nuevo => {
        this.ocupado.set(false);
        this.notifier.showSuccess(
          this.transloco.translate('pos.sunat.emitidoOk', {
            numero: nuevo.numeroCompleto,
          })
        );
        this.cargar();
        this.comprobanteEmitido.emit();
      },
      error: (err: unknown) => {
        this.ocupado.set(false);
        void this.mostrarError(err, 'pos.sunat.emitidoError');
        this.cargar();
      },
    });
  }

  private pedirArchivo(
    peticion: Observable<Blob>,
    alRecibir: (blob: Blob) => void
  ): void {
    this.ocupado.set(true);
    peticion.subscribe({
      next: blob => {
        this.ocupado.set(false);
        alRecibir(blob);
      },
      error: (err: unknown) => {
        this.ocupado.set(false);
        void this.mostrarError(err, 'pos.sunat.archivoError');
      },
    });
  }

  private async mostrarError(err: unknown, fallback: string): Promise<void> {
    const code = await problemCode(err);
    const key = sunatErrorKey(code);
    const mensaje = this.transloco.translate(key ?? fallback);
    // Codes forwarded by the billing API have no translation, so they travel with the message
    this.notifier.showError(!key && code ? `${mensaje} (${code})` : mensaje);
  }
}
