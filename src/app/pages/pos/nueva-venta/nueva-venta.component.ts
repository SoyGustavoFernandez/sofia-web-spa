import {
  Component,
  HostListener,
  OnInit,
  inject,
  signal,
  computed,
  effect,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators, FormControl, FormGroup } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import {
  TranslocoModule,
  TranslocoService,
  provideTranslocoScope,
} from '@jsverse/transloco';
import { MatDialog } from '@angular/material/dialog';
import { MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { forkJoin, of, Subject } from 'rxjs';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  switchMap,
} from 'rxjs/operators';
import { MaterialModule } from '@shared/material.module';
import {
  PageHeaderComponent,
  BreadcrumbItem,
} from '@shared/components/page-header/page-header.component';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { AuthService } from '@core/auth/auth.service';
import { POS_DRAFT_PREFIX, userStorageKey } from '@core/auth/user-storage';
import { LECTURA_RECETAS_IA } from '@core/config/lectura-recetas-ia.token';
import { VentaService } from '../services/venta.service';
import { loteQueVenceAntes, porVencer } from '../utils/lote-vencimiento.util';
import { porcentajeDeDescuento, precioConDescuento } from '../utils/descuento.util';
import { calcularVuelto, roundMoney } from '../utils/vuelto.util';
import {
  CreateVentaRequest,
  CreateVentaDetalleRequest,
  MetodoPago,
  EstadoVenta,
  CondicionVenta,
  LoteDisponibleVenta,
  PresentacionProductoVenta,
} from '../models/venta.model';
import { TipoComprobante } from '../../series-fiscales/models/serie-fiscal.model';
import { rucValidator } from '@shared/utils/ruc.util';
import { SUNAT_ERROR_KEYS } from '@shared/utils/sunat-error.util';
import { SesionCajaService } from '../../sesiones-caja/services/sesion-caja.service';
import { EstadoSesion } from '../../sesiones-caja/models/sesion-caja.model';
import { MedicamentoService } from '../../medicamentos/services/medicamento.service';
import { MedicamentoListItem } from '../../medicamentos/models/medicamento.model';
import { PacienteService } from '../../pacientes/services/paciente.service';
import { PacienteListItem } from '../../pacientes/models/paciente.model';
import { tipoDocumentoKey } from '@shared/utils/tipo-documento.util';
import { AseguradoraService } from '../../aseguradoras/services/aseguradora.service';
import { AseguradoraListItem } from '../../aseguradoras/models/aseguradora.model';
import { RecetaMedicaService } from '../../recetas-medicas/services/receta-medica.service';
import {
  ItemSugerido,
  RecetaListItem,
} from '../../recetas-medicas/models/receta-medica.model';
import {
  ConfirmarVentaDialogComponent,
  ConfirmarVentaDialogData,
} from '../dialogs/confirmar-venta-dialog/confirmar-venta-dialog.component';
import {
  ComprobanteDialogComponent,
  ComprobanteDialogData,
} from '../dialogs/comprobante-dialog/comprobante-dialog.component';
import { AperturarCajaDialogComponent } from '../dialogs/aperturar-caja-dialog/aperturar-caja-dialog.component';
import { OrigenMedicamento } from '../../citas/models/atencion.model';
import {
  AtencionPendiente,
  AtencionPendienteService,
} from '../../citas/services/atencion-pendiente.service';
import {
  PosDraft,
  isEmptyPosDraft,
  parsePosDraft,
  serializePosDraft,
} from './pos-draft';
import { PermisoDirective } from '@shared/directives/permiso.directive';

interface CartLine {
  loteId: string;
  productoNombre: string;
  numeroLote: string;
  cantidadDisponible: number;
  cantidad: number;
  precioUnitario: number;
  presentacionVentaId?: string;
  presentacionDescripcion?: string;
  cantidadEnPresentacion?: number;
  presentacionCantidadUnidadesBase?: number;
  // Missing on drafts saved before the POS knew it: the line is then "unknown" and only the backend decides
  condicionVenta?: CondicionVenta;
  // Present only on a discounted line: precioUnitario is then what is charged
  precioLista?: number;
  descuentoPorcentaje?: number;
  descuentoMotivo?: string;
}

interface DescuentoLinea {
  porcentaje: number;
  motivo: string;
}

interface PagoLine {
  metodoPago: MetodoPago;
  monto: number;
  referencia: string;
}

type CatalogTab = 'buscar' | 'receta';
// SUNAT catalog 06 code of a patient identified by RUC
const TIPO_DOCUMENTO_RUC = '6';
type VentaDraft = PosDraft<CartLine, PagoLine, AseguradoraListItem>;

const VERIFICACION_RECETA_REQUERIDA = 'Venta.Receta.VerificacionRequerida';

// Backend business-rule codes that have a specific message instead of the generic sale error
const VENTA_ERROR_KEYS: Record<string, string> = {
  ...SUNAT_ERROR_KEYS,
  'Venta.SinPrecio': 'pos.messages.sinPrecio',
  'Venta.Seguro.MontoInvalido': 'pos.messages.seguroMontoInvalido',
  'CreateVentaCommand.MontoCubiertoSeguro': 'pos.messages.seguroMontoInvalido',
  'CompletarVentaCommand.MontoCubiertoSeguro':
    'pos.messages.seguroMontoInvalido',
  'CreateVentaCommand.AseguradoraId': 'pos.messages.seguroSinAseguradora',
  'CompletarVentaCommand.AseguradoraId': 'pos.messages.seguroSinAseguradora',
  'Aseguradora.NotFound': 'pos.messages.aseguradoraNoEncontrada',
  'Venta.Caja.NoPropia': 'pos.messages.cajaNoPropia',
  'Venta.Caja.SinSesionAbierta': 'pos.messages.cajaSinSesionAbierta',
  'Venta.Pagos.VueltoExcedeEfectivo': 'pos.messages.vueltoExcedeEfectivo',
  'Venta.Pagos.ReferenciaRequerida': 'pos.messages.referenciaRequerida',
  'CreateVentaCommand.Pagos.ReferenciaRequerida':
    'pos.messages.referenciaRequerida',
  'CompletarVentaCommand.Pagos.ReferenciaRequerida':
    'pos.messages.referenciaRequerida',
  'Venta.Receta.Requerida': 'pos.messages.recetaRequerida',
  'Venta.Receta.NoEncontrada': 'pos.messages.recetaNoEncontrada',
  'Venta.Receta.OtroPaciente': 'pos.messages.recetaOtroPaciente',
  'Venta.Receta.Agotada': 'pos.messages.recetaAgotada',
  'Venta.Receta.NumeroRequerido': 'pos.messages.recetaNumeroRequerido',
  [VERIFICACION_RECETA_REQUERIDA]: 'pos.messages.recetaVerificacionRequerida',
  'Atencion.LoteNoVendido': 'pos.messages.atencionLote',
  'Atencion.VentaPrevia': 'pos.messages.atencionVentaPrevia',
  'CitaServicio.YaCerrada': 'pos.messages.atencionCerrada',
  'Venta.Lote.Vencido': 'pos.messages.loteVencido',
  'Venta.Lote': 'pos.messages.loteNoEncontrado',
  'Venta.Stock': 'pos.messages.stockInsuficiente',
  'Venta.Cuarentena': 'pos.messages.loteCuarentena',
  'Venta.Caja': 'pos.messages.cajaSinSesionAbierta',
  'Venta.Completar': 'pos.messages.ventaNoPendiente',
  'Venta.Actualizar': 'pos.messages.ventaNoPendiente',
  'Venta.Pagos': 'pos.messages.pagosInvalidos',
  'Venta.Presentacion': 'pos.messages.presentacionInvalida',
  'Venta.Detalles': 'pos.messages.carritoVacio',
  'Venta.SerieBoleta.NoConfigurada': 'pos.messages.serieBoletaNoConfigurada',
  'Venta.Empresa.SinRuc': 'pos.messages.empresaSinRuc',
  'Auth.Sucursal': 'pos.messages.contextError',
  'Concurrency.Conflict': 'errors.concurrencyConflict',
};
import { AnalisisIaAvisoComponent } from '../../recetas-medicas/analisis-ia-aviso/analisis-ia-aviso.component';
import { mensajeStockSinRegistro } from '@core/services/shared/stock-sin-registro';
import { planError } from '@shared/utils/plan-error.util';
import {
  ProductoNuevo,
  ProductoNuevoDialogComponent,
  ProductoNuevoDialogData,
} from '../dialogs/producto-nuevo-dialog/producto-nuevo-dialog.component';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

@Component({
  selector: 'app-nueva-venta',
  standalone: true,
  templateUrl: './nueva-venta.component.html',
  styleUrl: './nueva-venta.component.scss',
  providers: [
    provideTranslocoScope('pos'),
    provideTranslocoScope('recetas-medicas'),
  ],
  imports: [ConfirmarDirective, 
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    TranslocoModule,
    MaterialModule,
    PageHeaderComponent,
    PermisoDirective,
    AnalisisIaAvisoComponent,
  ],
})
export class NuevaVentaComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly dialog = inject(MatDialog);
  private readonly authService = inject(AuthService);
  private readonly sesionCajaService = inject(SesionCajaService);
  private readonly medicamentoService = inject(MedicamentoService);
  private readonly pacienteService = inject(PacienteService);
  private readonly aseguradoraService = inject(AseguradoraService);
  private readonly ventaService = inject(VentaService);
  private readonly recetaMedicaService = inject(RecetaMedicaService);
  private readonly atencionPendiente = inject(AtencionPendienteService);

  // A service being charged: it travels with this sale and never goes into the saved draft
  readonly atencion = signal<AtencionPendiente | null>(null);
  readonly loteAplicado = signal('');
  readonly aplicaCompraAhora = computed(
    () => this.atencion()?.datos.origen === OrigenMedicamento.CompradoAhora
  );
  private readonly loteAplicadoElegido = computed(() => {
    const lotes = [...new Set(this.cart().map(l => l.loteId))];
    if (lotes.length === 1) return lotes[0];
    return lotes.includes(this.loteAplicado()) ? this.loteAplicado() : '';
  });
  readonly loteSeleccionado = this.loteAplicadoElegido;

  readonly MetodoPago = MetodoPago;
  readonly metodoPagoOpciones = [
    MetodoPago.Efectivo,
    MetodoPago.YapePlin,
    MetodoPago.Tarjeta,
    MetodoPago.Transferencia,
  ];

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.puntoVenta' },
    { label: 'breadcrumbs.ventas', route: '/pos' },
  ];

  readonly checkingSesion = signal(true);
  readonly sesionId = signal<string | null>(null);
  readonly procesando = signal(false);
  readonly guardandoPendiente = signal(false);
  readonly continuandoVentaId = signal<string | null>(null);
  readonly cargandoContinuacion = signal(false);
  private get draftKey(): string {
    return this.draftKeyFor(this.continuandoVentaId());
  }

  // Scoped by cashier so a shared POS terminal never shows another user's cart or customer
  private draftKeyFor(ventaId: string | null): string {
    const base = userStorageKey(POS_DRAFT_PREFIX, this.authService.userId());
    return ventaId ? `${base}-${ventaId}` : base;
  }

  // ── Column A: catalog tabs ────────────────────────────
  readonly activeTab = signal<CatalogTab>('buscar');
  readonly analisisIaActivo = signal(false);
  private readonly lecturaIaDisponible = inject(LECTURA_RECETAS_IA);
  // Without Recetas:Analizar, or while prescription reading is off, the scan tab is hidden and only the catalog search remains
  readonly puedeEscanearReceta = computed(() =>
    this.lecturaIaDisponible && this.authService.hasPermission('Recetas', 'Analizar')
  );

  readonly catalogoForm = this.fb.group({ productoNombre: [''] });
  readonly medicamentoOptions = signal<MedicamentoListItem[]>([]);
  readonly condicionLabels = signal<string[]>([]);
  readonly condicionFiltro = signal<number | null>(null);
  private readonly buscarProductos$ = new Subject<string>();
  readonly selectedMedicamentoId = signal<string | null>(null);
  readonly loteOptions = signal<LoteDisponibleVenta[]>([]);
  readonly selectedLote = signal<LoteDisponibleVenta | null>(null);
  // Warns, never blocks: at the counter the older lot is not always at hand
  readonly loteAnterior = computed(() => {
    const elegido = this.selectedLote();
    return elegido ? loteQueVenceAntes(this.loteOptions(), elegido) : null;
  });
  readonly porVencer = porVencer;
  readonly puedeDescontar = signal(false);
  readonly descuentoMaximo = signal(0);
  readonly descuentoForm = new FormGroup({
    valor: new FormControl<number | null>(null),
    tipo: new FormControl<'porcentaje' | 'soles'>('porcentaje', { nonNullable: true }),
    motivo: new FormControl('', { nonNullable: true }),
  });
  readonly addForm = this.fb.group({ cantidad: [1], precio: [0] });
  readonly presentacionOptions = signal<PresentacionProductoVenta[]>([]);
  // '' (not null) marks "unidad base": mat-select's option-matching skips options whose value is null/undefined,
  // so a mat-option [value]="null" can never render as the selected trigger text.
  readonly selectedPresentacionId = signal<string>('');
  readonly selectedPresentacion = computed(
    () =>
      this.presentacionOptions().find(
        p => p.id === this.selectedPresentacionId()
      ) ?? null
  );

  // Scan prescription
  readonly recetaImagen = signal<File | null>(null);
  readonly recetaPreview = signal<string | null>(null);
  readonly recetaLoading = signal(false);
  readonly recetaDragging = signal(false);
  readonly itemsDetectados = signal<ItemSugerido[] | null>(null);
  readonly itemsAgregadosNombres = signal<Set<string>>(new Set());

  readonly cart = signal<CartLine[]>([]);

  readonly clienteForm = this.fb.group({ clienteNombre: [''] });
  readonly clienteOptions = signal<PacienteListItem[]>([]);
  readonly selectedCliente = signal<PacienteListItem | null>(null);
  // Registered prescription of the selected customer, attached to every sale line (the backend enforces it per product)
  readonly recetaOptions = signal<RecetaListItem[]>([]);
  readonly selectedRecetaId = signal<string>('');

  // Company rule mirrored from the backend; strict until it loads, and strict when it cannot be read
  readonly exigirRegistroReceta = signal(true);
  // Never persisted in drafts: whoever charges the sale has to tick it again
  readonly recetaVerificada = signal(false);
  // The backend asked for the confirmation on lines the POS could not classify (old drafts)
  private readonly verificacionPedidaPorServidor = signal(false);
  private readonly lineasConReceta = computed(() =>
    this.cart().filter(
      l =>
        l.condicionVenta !== undefined &&
        l.condicionVenta !== CondicionVenta.VentaLibreOTC
    )
  );
  private readonly tieneLineaControlada = computed(() =>
    this.lineasConReceta().some(
      l => l.condicionVenta !== CondicionVenta.RecetaSimple
    )
  );
  // Flexible companies sell simple-prescription products without a registered prescription once the cashier vouches for the paper one
  readonly requiereVerificacionReceta = computed(
    () =>
      !this.exigirRegistroReceta() &&
      !this.selectedRecetaId() &&
      !this.tieneLineaControlada() &&
      (this.lineasConReceta().length > 0 ||
        (this.verificacionPedidaPorServidor() && this.cart().length > 0))
  );
  // Reason shown while checkout is blocked; the backend still enforces the prescription per product
  readonly recetaAvisoKey = computed<string | null>(() => {
    const receta = this.recetaOptions().find(
      r => r.id === this.selectedRecetaId()
    );
    if (this.tieneLineaControlada()) {
      if (!this.selectedRecetaId()) return 'checkout.recetaControladaHint';
      return receta && !receta.numeroReceta
        ? 'checkout.recetaSinNumeroHint'
        : null;
    }
    return this.exigirRegistroReceta() &&
      !this.selectedRecetaId() &&
      this.lineasConReceta().length > 0
      ? 'checkout.recetaPendienteHint'
      : null;
  });

  // Insurance coverage is built but hidden from the UI until the pharmacy starts working with aseguradoras.
  readonly mostrarAseguradora = false;
  readonly seguroExpanded = signal(false);
  readonly seguroForm = this.fb.group({
    aseguradoraNombre: [''],
    montoCubierto: [null as number | null, [Validators.min(0)]],
  });
  private readonly montoCubiertoValue = signal<number | null>(null);
  readonly aseguradoraOptions = signal<AseguradoraListItem[]>([]);
  readonly selectedAseguradora = signal<AseguradoraListItem | null>(null);

  readonly pagos = signal<PagoLine[]>([
    { metodoPago: MetodoPago.Efectivo, monto: 0, referencia: '' },
  ]);
  readonly modoPagoAvanzado = signal(false);
  readonly metodoPagoSimpleSeleccionado = computed(() =>
    this.pagos().length === 1 ? this.pagos()[0].metodoPago : null
  );

  // ── Receipt type ────────────────────────────────────────
  readonly TipoComprobante = TipoComprobante;
  // Never persisted in drafts, which hold no customer data
  readonly tipoComprobante = signal(TipoComprobante.Boleta);
  readonly facturaForm = this.fb.nonNullable.group({
    ruc: ['', [Validators.required, rucValidator]],
    razonSocial: [
      '',
      [
        Validators.required,
        Validators.pattern(/\S/),
        Validators.maxLength(200),
      ],
    ],
    direccion: ['', [Validators.maxLength(200)]],
  });
  private readonly facturaStatus = toSignal(this.facturaForm.statusChanges, {
    initialValue: this.facturaForm.status,
  });
  readonly esFactura = computed(
    () => this.tipoComprobante() === TipoComprobante.Factura
  );
  readonly comprobanteCompleto = computed(
    () => !this.esFactura() || this.facturaStatus() === 'VALID'
  );

  readonly subtotalBruto = computed(
    () =>
      this.cart().reduce((s, l) => s + l.cantidad * l.precioUnitario, 0) +
      (this.atencion()?.precio ?? 0)
  );
  // Coverage only counts when an insurer is selected; the backend ignores it otherwise
  readonly montoCubiertoSeguro = computed(() =>
    this.selectedAseguradora() ? (this.montoCubiertoValue() ?? 0) : 0
  );
  readonly montoCubiertoValido = computed(() => {
    const monto = this.montoCubiertoValue();
    return monto == null || (monto >= 0 && monto <= this.subtotalBruto());
  });
  readonly montoAPagar = computed(
    () => this.subtotalBruto() - this.montoCubiertoSeguro()
  );
  readonly totalPagado = computed(() =>
    this.pagos().reduce((s, p) => s + (p.monto || 0), 0)
  );
  // Rounded to cents so split payments that add up to the total leave exactly 0 pending
  readonly montoPendiente = computed(() =>
    roundMoney(this.montoAPagar() - this.totalPagado())
  );
  // Non-cash payments must carry their operation number (mirrors Venta.Pagos.ReferenciaRequerida)
  readonly referenciasCompletas = computed(() =>
    this.pagos().every(p => !this.referenciaFaltante(p))
  );
  readonly efectivoRecibido = computed(() =>
    this.pagos()
      .filter(p => p.metodoPago === MetodoPago.Efectivo)
      .reduce((s, p) => s + (p.monto || 0), 0)
  );
  readonly subtotalSinIgv = computed(() => this.subtotalBruto() / 1.18);
  readonly igv = computed(() => this.subtotalBruto() - this.subtotalSinIgv());
  readonly cambioAEntregar = computed(() =>
    calcularVuelto(
      this.montoAPagar(),
      this.pagos().map(p => p.monto)
    )
  );

  readonly puedeProcesar = computed(() => {
    const pendiente = this.montoPendiente();
    // Change leaves the drawer, so it must be covered by the cash handed over (mirrors Venta.Pagos.VueltoExcedeEfectivo)
    const cubierto =
      pendiente === 0 ||
      (pendiente < 0 && this.cambioAEntregar() <= this.efectivoRecibido());
    const recetaConfirmada =
      !this.requiereVerificacionReceta() || this.recetaVerificada();
    return (
      (this.cart().length > 0 || !!this.atencion()) &&
      (!this.aplicaCompraAhora() || !!this.loteAplicadoElegido()) &&
      !!this.sesionId() &&
      cubierto &&
      this.referenciasCompletas() &&
      this.montoCubiertoValido() &&
      recetaConfirmada &&
      this.comprobanteCompleto() &&
      !this.recetaAvisoKey() &&
      !this.procesando()
    );
  });

  readonly puedeGuardarPendiente = computed(
    () =>
      !this.atencion() &&
      this.cart().length > 0 &&
      !!this.sesionId() &&
      !this.procesando() &&
      !this.guardandoPendiente()
  );

  get itemsReceta(): ItemSugerido[] {
    return (
      this.itemsDetectados()?.filter(i => i.tipoSugerencia === 'Receta') ?? []
    );
  }

  get itemsSugerencia(): ItemSugerido[] {
    return (
      this.itemsDetectados()?.filter(
        i => i.tipoSugerencia === 'Recomendacion'
      ) ?? []
    );
  }

  constructor() {
    this.buscarProductos$
      .pipe(
        debounceTime(300),
        switchMap(term =>
          this.medicamentoService
            .search({
              nombreComercial: term || undefined,
              condicionVenta: this.condicionFiltro() ?? undefined,
              incluirStock: true,
              // The badge must match the lots offered below: own branch, sellable stock only.
              soloStockVendibleEnMiSucursal: true,
              // Only rank by sales when the cashier hasn't narrowed the catalog down themselves.
              ordenarPorMasVendidos: !term && this.condicionFiltro() === null,
              pageNumber: 1,
              pageSize: 12,
            })
            .pipe(
              // Handled inside switchMap so one failed request doesn't kill the search stream.
              catchError((err: unknown) => {
                this.notifier.showError(
                  this.ventaErrorMessage(err, 'pos.messages.catalogoError')
                );
                return of({ items: [] as MedicamentoListItem[] });
              })
            )
        ),
        takeUntilDestroyed()
      )
      .subscribe(result => this.medicamentoOptions.set(result.items));

    this.catalogoForm.controls.productoNombre.valueChanges
      .pipe(distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(term =>
        this.buscarProductos$.next(typeof term === 'string' ? term : '')
      );

    this.clienteForm.controls.clienteNombre.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap(term => {
          if (!term || typeof term !== 'string')
            return of({ items: [] as PacienteListItem[] });
          this.selectedCliente.set(null);
          this.limpiarRecetasCliente();
          const esDocumento = /^\d+$/.test(term.trim());
          return esDocumento
            ? this.pacienteService.search({
                docIdentidadGub: term.trim(),
                pageNumber: 1,
                pageSize: 20,
              })
            : this.pacienteService.search({
                nombreApellidos: term,
                pageNumber: 1,
                pageSize: 20,
              });
        }),
        takeUntilDestroyed()
      )
      .subscribe(result => this.clienteOptions.set(result.items));

    this.seguroForm.controls.aseguradoraNombre.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap(term => {
          if (!term || typeof term !== 'string')
            return of({ items: [] as AseguradoraListItem[] });
          this.selectedAseguradora.set(null);
          return this.aseguradoraService.search({
            nombreComercial: term,
            pageNumber: 1,
            pageSize: 20,
          });
        }),
        takeUntilDestroyed()
      )
      .subscribe(result => this.aseguradoraOptions.set(result.items));

    this.seguroForm.controls.montoCubierto.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(monto => {
        this.montoCubiertoValue.set(monto);
        this.saveDraft();
      });

    // Coverage can never exceed the sale total, which changes with the cart
    effect(() => {
      const control = this.seguroForm.controls.montoCubierto;
      control.setValidators([
        Validators.min(0),
        Validators.max(this.subtotalBruto()),
      ]);
      control.updateValueAndValidity({ emitEvent: false });
    });

    effect(() => this.saveDraft());

    // The confirmation is dropped as soon as the cart stops needing it, so it never carries over to another sale
    effect(() => {
      if (!this.requiereVerificacionReceta()) this.recetaVerificada.set(false);
    });
  }

  ngOnInit(): void {
    const continuarId = this.route.snapshot.queryParamMap.get('continuar');
    if (continuarId) {
      this.cargarVentaPendiente(continuarId);
    } else {
      const atencion = this.atencionPendiente.tomar();
      if (atencion) {
        this.iniciarAtencion(atencion);
      } else {
        this.restoreDraft();
      }
    }

    this.checkSesionCaja();
    this.ventaService.configuracion().subscribe({
      next: config => {
        this.exigirRegistroReceta.set(config.exigirRegistroReceta);
        this.puedeDescontar.set(!!config.puedeDescontar);
        this.descuentoMaximo.set(config.descuentoMaximo ?? 0);
      },
      error: () => this.exigirRegistroReceta.set(true),
    });
    this.medicamentoService
      .getCondicionesVenta()
      .subscribe(labels => this.condicionLabels.set(labels));
    this.buscarProductos$.next('');
  }

  private iniciarAtencion(atencion: AtencionPendiente): void {
    this.atencion.set(atencion);
    if (!atencion.paciente) return;
    this.clienteForm.controls.clienteNombre.setValue(
      atencion.paciente.nombreApellidos,
      { emitEvent: false }
    );
    this.selectCliente(atencion.paciente);
  }

  descartarAtencion(): void {
    this.resetVenta();
    void this.router.navigate(['/citas']);
  }

  // Only the cashier's own open drawer in the active branch can take this sale's cash
  private checkSesionCaja(): void {
    const sucursalId = this.authService.sucursalId();
    const empleadoId = this.authService.empleadoId();
    if (!sucursalId || !empleadoId) {
      this.checkingSesion.set(false);
      return;
    }
    this.checkingSesion.set(true);
    this.sesionCajaService
      .search({
        sucursalId,
        empleadoId,
        estadoSesion: EstadoSesion.Abierta,
        pageNumber: 1,
        pageSize: 1,
      })
      .subscribe({
        next: result => {
          this.sesionId.set(result.items[0]?.id ?? null);
          this.checkingSesion.set(false);
        },
        error: () => this.checkingSesion.set(false),
      });
  }

  abrirCaja(): void {
    const ref = this.dialog.open(AperturarCajaDialogComponent, {
      width: '450px',
    });
    ref.afterClosed().subscribe((success: boolean | undefined) => {
      if (success) {
        this.checkSesionCaja();
      }
    });
  }

  private cargarVentaPendiente(ventaId: string): void {
    this.continuandoVentaId.set(ventaId);
    this.cargandoContinuacion.set(true);

    this.ventaService.getById(ventaId).subscribe({
      next: venta => {
        if (venta.estado !== 'Pendiente') {
          this.notifier.showError(
            this.transloco.translate('pos.messages.ventaYaNoPendiente')
          );
          this.cargandoContinuacion.set(false);
          this.continuandoVentaId.set(null);
          this.router.navigate(['/pos', ventaId]);
          return;
        }

        // A failed lookup only loses the extra stock on top of what the pending sale already reserved.
        const stockLookups = venta.detalles.map(d =>
          this.ventaService
            .lotesDisponibles({ productoNombre: d.productoNombre })
            .pipe(
              catchError((err: unknown) => {
                this.notifier.showError(
                  this.ventaErrorMessage(err, 'pos.messages.lotesError')
                );
                return of<LoteDisponibleVenta[]>([]);
              })
            )
        );

        (stockLookups.length > 0 ? forkJoin(stockLookups) : of([])).subscribe(
          resultados => {
            const cart: CartLine[] = venta.detalles.map((d, i) => {
              const lote = resultados[i]?.find(l => l.loteId === d.loteId);
              const tienePresentacion =
                !!d.presentacionVentaId && !!d.cantidadEnPresentacion;
              return {
                loteId: d.loteId,
                productoNombre: d.productoNombre,
                numeroLote: d.numeroLote,
                cantidadDisponible: (lote?.cantidadFisica ?? 0) + d.cantidad,
                cantidad: d.cantidad,
                precioUnitario: d.precioUnitario,
                presentacionVentaId: d.presentacionVentaId ?? undefined,
                presentacionDescripcion: d.presentacionDescripcion ?? undefined,
                cantidadEnPresentacion: d.cantidadEnPresentacion ?? undefined,
                presentacionCantidadUnidadesBase: tienePresentacion
                  ? d.cantidad / d.cantidadEnPresentacion!
                  : undefined,
                condicionVenta: d.condicionVenta ?? undefined,
                ...(d.precioLista && {
                  precioLista: d.precioLista,
                  descuentoPorcentaje: Math.floor((1 - d.precioUnitario / d.precioLista) * 1_000_000) / 10_000,
                  descuentoMotivo: d.descuentoMotivo ?? '',
                }),
              };
            });
            this.cart.set(cart);

            if (venta.clienteId) {
              const cliente: PacienteListItem = {
                id: venta.clienteId,
                tipoDocumento: venta.clienteTipoDocumento,
                docIdentidadGub: venta.clienteDocumento ?? '',
                nombreApellidos: venta.clienteNombre ?? '',
                fechaNacimiento: '',
                contactoPrimario: null,
              };
              this.selectedCliente.set(cliente);
              this.clienteForm.controls.clienteNombre.setValue(
                cliente as unknown as string,
                { emitEvent: false }
              );
              this.cargarRecetasCliente(
                venta.clienteId,
                venta.detalles.find(d => d.recetaId)?.recetaId ?? ''
              );
            }

            this.restorePagosDraft();
            this.cargandoContinuacion.set(false);
          }
        );
      },
      error: () => {
        this.notifier.showError(
          this.transloco.translate('pos.ventasDetail.loadError')
        );
        this.cargandoContinuacion.set(false);
        this.continuandoVentaId.set(null);
      },
    });
  }

  setTab(tab: CatalogTab): void {
    this.activeTab.set(tab);
  }

  private saveDraft(): void {
    // Skip while a pending sale's server data is still loading: cart/pagos are momentarily
    // empty/default at that point, and saving would wipe the per-venta draft before it's read.
    if (this.cargandoContinuacion() || this.atencion()) return;
    // On logout userId turns null and re-triggers this effect: never persist the cart without an owner
    if (!this.authService.userId()) return;
    const draft: VentaDraft = {
      cart: this.cart(),
      pagos: this.continuandoVentaId()
        ? this.pagosRecuperables(this.pagos())
        : this.pagos(),
      clienteId: this.selectedCliente()?.id ?? null,
      recetaId: this.selectedRecetaId(),
      aseguradora: this.selectedAseguradora(),
      montoCubierto: this.seguroForm.value.montoCubierto ?? null,
      seguroExpanded: this.seguroExpanded(),
    };
    if (isEmptyPosDraft(draft)) {
      localStorage.removeItem(this.draftKey);
      return;
    }
    localStorage.setItem(this.draftKey, serializePosDraft(draft));
  }

  private restoreDraft(): void {
    const draft = this.readDraft();
    if (!draft) return;
    if (draft.cart.length > 0) this.cart.set(draft.cart);
    if (draft.pagos.length > 0) {
      this.pagos.set(draft.pagos);
      if (draft.pagos.length > 1) this.modoPagoAvanzado.set(true);
    }
    if (draft.clienteId) this.restaurarCliente(draft.clienteId, draft.recetaId);
    if (draft.aseguradora) {
      this.selectedAseguradora.set(draft.aseguradora);
      this.seguroForm.controls.aseguradoraNombre.setValue(
        draft.aseguradora as unknown as string,
        { emitEvent: false }
      );
    }
    if (draft.montoCubierto != null) {
      this.seguroForm.controls.montoCubierto.setValue(draft.montoCubierto, {
        emitEvent: false,
      });
      this.montoCubiertoValue.set(draft.montoCubierto);
    }
    if (draft.seguroExpanded) this.seguroExpanded.set(true);
  }

  // Expired, corrupt or legacy drafts are dropped from storage instead of restored
  private readDraft(): VentaDraft | null {
    const draft = parsePosDraft<CartLine, PagoLine, AseguradoraListItem>(
      localStorage.getItem(this.draftKey)
    );
    if (!draft) localStorage.removeItem(this.draftKey);
    return draft;
  }

  // The draft keeps only the customer id; the id placeholder keeps it in the draft while the details load
  private restaurarCliente(clienteId: string, recetaId: string): void {
    this.selectedCliente.set({
      id: clienteId,
      tipoDocumento: null,
      docIdentidadGub: '',
      nombreApellidos: '',
      fechaNacimiento: '',
      contactoPrimario: null,
    });
    this.cargarRecetasCliente(clienteId, recetaId);
    this.pacienteService.getById(clienteId).subscribe({
      next: paciente => {
        if (this.selectedCliente()?.id !== clienteId) return;
        const cliente: PacienteListItem = {
          id: paciente.id,
          tipoDocumento: paciente.tipoDocumento,
          docIdentidadGub: paciente.docIdentidadGub,
          nombreApellidos: paciente.nombreApellidos,
          fechaNacimiento: paciente.fechaNacimiento,
          contactoPrimario: paciente.contactoPrimario,
        };
        this.selectedCliente.set(cliente);
        this.clienteForm.controls.clienteNombre.setValue(
          cliente as unknown as string,
          { emitEvent: false }
        );
      },
      error: () => {
        if (this.selectedCliente()?.id === clienteId) this.limpiarCliente();
      },
    });
  }

  // A parked sale is not paid yet: typed cash is never kept, only non-cash rows that already carry an operation number
  private pagosRecuperables(pagos: PagoLine[]): PagoLine[] {
    return pagos.filter(
      p =>
        p.metodoPago !== MetodoPago.Efectivo &&
        p.monto > 0 &&
        !this.referenciaFaltante(p)
    );
  }

  // Once a new sale is held as Pendiente, move its recoverable payment rows to the venta's own key before resetVenta() wipes the generic one
  private persistPagosDraftForVenta(ventaId: string): void {
    const pagos = this.pagosRecuperables(this.pagos());
    if (pagos.length === 0) return;
    const draft: VentaDraft = {
      cart: [],
      pagos,
      clienteId: null,
      recetaId: '',
      aseguradora: null,
      montoCubierto: null,
      seguroExpanded: false,
    };
    localStorage.setItem(this.draftKeyFor(ventaId), serializePosDraft(draft));
  }

  // A Pendiente venta has no VentaPago rows server-side, so only its recoverable rows come back (older drafts may still hold cash)
  private restorePagosDraft(): void {
    const pagos = this.pagosRecuperables(this.readDraft()?.pagos ?? []);
    if (pagos.length > 0) {
      this.pagos.set(pagos);
      if (pagos.length > 1) this.modoPagoAvanzado.set(true);
    }
  }

  // ── Search product ─────────────────────────────────────
  setCondicionFiltro(value: number | null): void {
    this.condicionFiltro.set(value);
    const term = this.catalogoForm.value.productoNombre;
    this.buscarProductos$.next(typeof term === 'string' ? term : '');
  }

  stockBadgeClass(stockTotal: number | null): 'ok' | 'low' | 'bad' {
    if (!stockTotal) return 'bad';
    return stockTotal <= 10 ? 'low' : 'ok';
  }

  stockBadgeLabel(stockTotal: number | null): string {
    const t = (k: string): string => this.transloco.translate(k, {}, 'pos');
    if (!stockTotal) return t('checkout.stockAgotado');
    return stockTotal <= 10
      ? t('checkout.stockBajo')
      : t('checkout.stockDisponible');
  }

  requiereReceta(medicamento: MedicamentoListItem): boolean {
    return medicamento.condicionVenta !== CondicionVenta.VentaLibreOTC;
  }

  selectMedicamento(medicamento: MedicamentoListItem): void {
    if (!medicamento.stockTotal) return;
    this.selectedMedicamentoId.set(medicamento.id);
    // The endpoint already returns only what this branch can sell (in stock, not expired, not quarantined)
    this.ventaService
      .lotesDisponibles({ productoId: medicamento.id })
      .subscribe({
        next: lotes => this.loteOptions.set(lotes),
        error: (err: unknown) => {
          this.loteOptions.set([]);
          this.notifier.showError(
            this.ventaErrorMessage(err, 'pos.messages.lotesError')
          );
        },
      });
  }

  abrirProductoNuevo(): void {
    const nombre = this.catalogoForm.controls.productoNombre.value;
    this.dialog
      .open<ProductoNuevoDialogComponent, ProductoNuevoDialogData, ProductoNuevo>(
        ProductoNuevoDialogComponent,
        { width: '640px', data: { nombre: typeof nombre === 'string' ? nombre : '' } }
      )
      .afterClosed()
      .subscribe(producto => {
        if (!producto) return;
        this.catalogoForm.controls.productoNombre.setValue(producto.nombre);
        this.buscarProductos$.next(producto.nombre);
        this.selectedMedicamentoId.set(producto.id);
        this.ventaService.lotesDisponibles({ productoId: producto.id }).subscribe({
          next: lotes => {
            this.loteOptions.set(lotes);
            if (lotes.length > 0) this.selectLote(lotes[0]);
          },
          error: (err: unknown) =>
            this.notifier.showError(
              this.ventaErrorMessage(err, 'pos.messages.lotesError')
            ),
        });
      });
  }

  selectLote(lote: LoteDisponibleVenta): void {
    this.selectedLote.set(lote);
    this.addForm.setValue({ cantidad: 1, precio: lote.precioVentaBase ?? 0 });
    this.presentacionOptions.set([]);
    this.selectedPresentacionId.set('');
    this.ventaService.presentacionesProducto(lote.productoId).subscribe({
      next: presentaciones => this.presentacionOptions.set(presentaciones),
      error: (err: unknown) => {
        this.presentacionOptions.set([]);
        this.notifier.showError(
          this.ventaErrorMessage(err, 'pos.messages.presentacionesError')
        );
      },
    });
  }

  floorDiv(a: number, b: number): number {
    return b > 0 ? Math.floor(a / b) : 0;
  }

  onPresentacionChange(presentacionId: string): void {
    this.selectedPresentacionId.set(presentacionId);
    const presentacion = this.presentacionOptions().find(
      p => p.id === presentacionId
    );
    const precioBase = this.selectedLote()?.precioVentaBase ?? 0;
    this.addForm.patchValue({
      cantidad: 1,
      precio: presentacion ? presentacion.precioVenta : precioBase,
    });
  }

  agregarAlCarrito(): void {
    const lote = this.selectedLote();
    if (!lote) {
      return;
    }
    const cantidadIngresada = Number(this.addForm.value.cantidad);
    const precioIngresado = Number(this.addForm.value.precio);
    const presentacion = this.selectedPresentacion();

    // Cantidad/precio are entered in the chosen presentación's own units (e.g. "Cajas x10" at S/45/caja);
    // the cart — and the backend — always work in base units, so convert before any stock/cart math.
    const cantidadBase = presentacion
      ? cantidadIngresada * presentacion.cantidadUnidadesBase
      : cantidadIngresada;
    const precioUnitarioBase = presentacion
      ? precioIngresado / presentacion.cantidadUnidadesBase
      : precioIngresado;

    if (cantidadBase > lote.cantidadFisica) {
      this.notifier.showError(
        this.transloco.translate('pos.messages.stockMaxReached', {
          stock: lote.cantidadFisica,
        })
      );
      return;
    }
    if (precioIngresado <= 0) {
      this.notifier.showError(
        this.transloco.translate('pos.messages.sinPrecio')
      );
      return;
    }
    if (cantidadIngresada <= 0) {
      this.notifier.showError(
        this.transloco.translate('pos.messages.cantidadPrecioInvalidos')
      );
      return;
    }

    const descuento = this.descuentoDeLinea(cantidadBase * precioUnitarioBase);
    if (descuento === undefined) return;

    this.pushCartLine(
      lote,
      cantidadBase,
      precioUnitarioBase,
      presentacion,
      cantidadIngresada,
      descuento
    );
    this.descuentoForm.reset({ valor: null, tipo: 'porcentaje', motivo: '' });
    this.selectedLote.set(null);
    this.selectedMedicamentoId.set(null);
    this.loteOptions.set([]);
    this.presentacionOptions.set([]);
    this.selectedPresentacionId.set('');
  }

  private pushCartLine(
    lote: LoteDisponibleVenta,
    cantidad: number,
    precio: number,
    presentacion?: PresentacionProductoVenta | null,
    cantidadEnPresentacion?: number,
    descuento: DescuentoLinea | null = null
  ): void {
    const precioCobrado = descuento ? precioConDescuento(precio, descuento.porcentaje) : precio;
    // Lines with different discounts stay apart, each one keeps its own reason
    const key = (l: { loteId: string; presentacionVentaId?: string; descuentoPorcentaje?: number }): string =>
      `${l.loteId}|${l.presentacionVentaId ?? ''}|${l.descuentoPorcentaje ?? 0}`;
    const nuevaKey = key({
      loteId: lote.loteId,
      presentacionVentaId: presentacion?.id,
      descuentoPorcentaje: descuento?.porcentaje,
    });
    const existente = this.cart().find(l => key(l) === nuevaKey);
    if (existente) {
      const cantidadDeseada = existente.cantidad + cantidad;
      if (cantidadDeseada > lote.cantidadFisica) {
        this.notifier.showError(
          this.transloco.translate('pos.messages.stockMaxReached', {
            stock: lote.cantidadFisica,
          })
        );
      }
      const cantidadFinal = Math.min(cantidadDeseada, lote.cantidadFisica);
      this.cart.update(items =>
        items.map(it =>
          key(it) === nuevaKey
            ? {
                ...it,
                cantidad: cantidadFinal,
                precioUnitario: precioCobrado || it.precioUnitario,
                cantidadEnPresentacion: presentacion
                  ? (it.cantidadEnPresentacion ?? 0) +
                    (cantidadEnPresentacion ?? 0)
                  : undefined,
              }
            : it
        )
      );
      return;
    }
    this.cart.update(items => [
      ...items,
      {
        loteId: lote.loteId,
        productoNombre: lote.productoNombre,
        numeroLote: lote.numeroLote,
        cantidadDisponible: lote.cantidadFisica,
        cantidad,
        precioUnitario: precioCobrado,
        ...(descuento && { precioLista: precio, descuentoPorcentaje: descuento.porcentaje, descuentoMotivo: descuento.motivo }),
        presentacionVentaId: presentacion?.id,
        presentacionDescripcion: presentacion?.descripcion,
        cantidadEnPresentacion: presentacion
          ? cantidadEnPresentacion
          : undefined,
        presentacionCantidadUnidadesBase: presentacion?.cantidadUnidadesBase,
        condicionVenta: lote.condicionVenta,
      },
    ]);
  }

  // ── Scan prescription ──────────────────────────────────
  private readSelectedFile(file: File): void {
    this.recetaImagen.set(file);
    this.itemsDetectados.set(null);
    this.itemsAgregadosNombres.set(new Set());
    const reader = new FileReader();
    reader.onload = e => this.recetaPreview.set(e.target?.result as string);
    reader.readAsDataURL(file);
  }

  onRecetaFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.readSelectedFile(file);
    input.value = '';
  }

  onRecetaDragOver(event: DragEvent): void {
    event.preventDefault();
    this.recetaDragging.set(true);
  }

  onRecetaDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.recetaDragging.set(false);
  }

  onRecetaDrop(event: DragEvent): void {
    event.preventDefault();
    this.recetaDragging.set(false);
    if (this.recetaLoading()) return;
    const file = event.dataTransfer?.files?.[0];
    if (file?.type.startsWith('image/')) this.readSelectedFile(file);
  }

  interpretarReceta(): void {
    const imagen = this.recetaImagen();
    if (!imagen) return;

    this.recetaLoading.set(true);
    this.recetaMedicaService.analizar(imagen).subscribe({
      next: items => {
        this.itemsDetectados.set(items);
        this.recetaLoading.set(false);
      },
      error: (err: unknown) => {
        this.recetaLoading.set(false);
        const plan = planError(err);
        this.notifier.showError(
          plan
            ? this.transloco.translate(plan.key, plan.params)
            : this.transloco.translate('recetasMedicas.scanner.error')
        );
      },
    });
  }

  limpiarReceta(): void {
    this.recetaImagen.set(null);
    this.recetaPreview.set(null);
    this.itemsDetectados.set(null);
    this.itemsAgregadosNombres.set(new Set());
  }

  confianzaLabel(confianza: number): string {
    const t = (k: string): string =>
      this.transloco.translate(k, {}, 'recetasMedicas');
    if (confianza >= 0.85) return t('scanner.confidence-high');
    if (confianza >= 0.65) return t('scanner.confidence-medium');
    return t('scanner.confidence-low');
  }

  confianzaClass(confianza: number): string {
    if (confianza >= 0.85) return 'high';
    if (confianza >= 0.65) return 'med';
    return 'low';
  }

  itemAgregado(item: ItemSugerido): boolean {
    return this.itemsAgregadosNombres().has(item.nombreOficial);
  }

  agregarItemDesdeReceta(item: ItemSugerido): void {
    if (!item.tieneStock || this.itemAgregado(item)) return;

    this.ventaService
      .lotesDisponibles({ productoNombre: item.nombreOficial })
      .subscribe({
        next: lotes => {
          const lote = lotes[0];
          if (!lote) {
            this.notifier.showError(
              this.transloco.translate('pos.messages.noStockLocalReceta')
            );
            return;
          }
          // The backend charges the catalog price, so the cart must show it too
          if (!lote.precioVentaBase) {
            this.notifier.showError(
              this.transloco.translate('pos.messages.sinPrecio')
            );
            return;
          }
          const cantidad = Math.min(
            item.cantidadSugerida ?? 1,
            lote.cantidadFisica
          );
          this.pushCartLine(lote, cantidad, lote.precioVentaBase);
          this.itemsAgregadosNombres.update(set =>
            new Set(set).add(item.nombreOficial)
          );
        },
        error: (err: unknown) =>
          this.notifier.showError(
            this.ventaErrorMessage(err, 'pos.messages.lotesError')
          ),
      });
  }

  // Null when there is no discount, undefined when what was typed cannot be applied
  private descuentoDeLinea(bruto: number): DescuentoLinea | null | undefined {
    const { valor, tipo, motivo } = this.descuentoForm.getRawValue();
    const porcentaje = porcentajeDeDescuento(valor ?? 0, tipo, bruto);
    if (!porcentaje) return null;
    if (porcentaje > this.descuentoMaximo() || porcentaje >= 100) {
      this.notifier.showError(
        this.transloco.translate('pos.messages.descuentoTope', { max: this.descuentoMaximo() })
      );
      return undefined;
    }
    if (!motivo.trim()) {
      this.notifier.showError(this.transloco.translate('pos.messages.descuentoMotivo'));
      return undefined;
    }
    return { porcentaje, motivo: motivo.trim() };
  }

  // ── Cart ────────────────────────────────────────────────
  ajustarCantidadCarrito(index: number, delta: number): void {
    this.cart.update(items =>
      items.map((it, i) => {
        if (i !== index) return it;
        // A line sold "por presentación" (e.g. Caja x10) steps by whole presentaciones, not single base units.
        const paso = it.presentacionCantidadUnidadesBase ?? 1;
        const nueva = it.cantidad + delta * paso;
        if (nueva <= 0) return it;
        if (nueva > it.cantidadDisponible) {
          this.notifier.showError(
            this.transloco.translate('pos.messages.stockMaxReached', {
              stock: it.cantidadDisponible,
            })
          );
          return it;
        }
        const nuevaEnPresentacion =
          it.cantidadEnPresentacion !== undefined
            ? it.cantidadEnPresentacion + delta
            : undefined;
        return {
          ...it,
          cantidad: nueva,
          cantidadEnPresentacion: nuevaEnPresentacion,
        };
      })
    );
  }

  quitarDelCarrito(index: number): void {
    this.cart.update(items => items.filter((_, i) => i !== index));
    if (this.cart().length === 0) this.resetPagos();
  }

  vaciarCarrito(): void {
    this.cart.set([]);
    this.resetPagos();
  }

  // Amounts typed for a cart that no longer exists must not leak into the next sale
  private resetPagos(): void {
    this.pagos.set([
      { metodoPago: MetodoPago.Efectivo, monto: 0, referencia: '' },
    ]);
    this.modoPagoAvanzado.set(false);
  }

  // ── Customer / Insurance ───────────────────────────────
  // Customer identity as shown at the POS, e.g. "DNI 45781236"; legacy patients without a type show only the number
  documentoCliente(p: PacienteListItem): string {
    const key = tipoDocumentoKey(p.tipoDocumento);
    return key
      ? `${this.transloco.translate(key)} ${p.docIdentidadGub}`
      : p.docIdentidadGub;
  }

  displayCliente = (p: PacienteListItem | string | null): string =>
    p && typeof p === 'object' ? p.nombreApellidos : (p ?? '');

  onClienteSelected(event: MatAutocompleteSelectedEvent): void {
    this.selectCliente(event.option.value as PacienteListItem);
  }

  selectCliente(paciente: PacienteListItem): void {
    this.selectedCliente.set(paciente);
    this.clienteOptions.set([]);
    this.cargarRecetasCliente(paciente.id);
    this.precargarFactura(paciente);
  }

  // A customer registered with a RUC prefills the factura data until the cashier types their own
  private precargarFactura(paciente: PacienteListItem | null): void {
    if (this.facturaForm.dirty) return;
    const conRuc = paciente?.tipoDocumento === TIPO_DOCUMENTO_RUC;
    this.facturaForm.setValue({
      ruc: conRuc ? paciente.docIdentidadGub : '',
      razonSocial: conRuc ? paciente.nombreApellidos : '',
      direccion: '',
    });
  }

  limpiarCliente(): void {
    this.clienteForm.controls.clienteNombre.setValue('', { emitEvent: false });
    this.selectedCliente.set(null);
    this.limpiarRecetasCliente();
    this.precargarFactura(null);
  }

  private cargarRecetasCliente(clienteId: string, recetaId = ''): void {
    this.selectedRecetaId.set(recetaId);
    this.recetaMedicaService
      .search({ clienteId, pageNumber: 1, pageSize: 50 })
      .subscribe({
        next: result => this.recetaOptions.set(result.items),
        error: () => this.recetaOptions.set([]),
      });
  }

  // Picks up prescriptions registered in another tab when the cashier returns to the POS
  @HostListener('window:focus')
  recargarRecetasCliente(): void {
    const cliente = this.selectedCliente();
    if (cliente) this.cargarRecetasCliente(cliente.id, this.selectedRecetaId());
  }

  private limpiarRecetasCliente(): void {
    this.recetaOptions.set([]);
    this.selectedRecetaId.set('');
  }

  clienteIniciales(): string {
    const nombre = this.selectedCliente()?.nombreApellidos;
    if (!nombre) return '?';
    const partes = nombre.trim().split(/\s+/);
    return ((partes[0]?.[0] ?? '') + (partes[1]?.[0] ?? '')).toUpperCase();
  }

  toggleSeguro(): void {
    this.seguroExpanded.update(v => !v);
  }

  displayAseguradora = (a: AseguradoraListItem | string | null): string =>
    a && typeof a === 'object' ? a.nombreComercial : (a ?? '');

  onAseguradoraSelected(event: MatAutocompleteSelectedEvent): void {
    this.selectAseguradora(event.option.value as AseguradoraListItem);
  }

  selectAseguradora(aseguradora: AseguradoraListItem): void {
    this.selectedAseguradora.set(aseguradora);
    this.aseguradoraOptions.set([]);
  }

  // ── Payments ────────────────────────────────────────────
  seleccionarMetodoPagoSimple(metodo: MetodoPago): void {
    this.pagos.set([
      { metodoPago: metodo, monto: this.montoAPagar(), referencia: '' },
    ]);
  }

  actualizarMontoPagoSimple(monto: number): void {
    this.updatePago(0, { monto });
  }

  activarPagoAvanzado(): void {
    this.modoPagoAvanzado.set(true);
  }

  volverAPagoSimple(): void {
    this.modoPagoAvanzado.set(false);
    this.pagos.set([
      {
        metodoPago: MetodoPago.Efectivo,
        monto: this.montoAPagar(),
        referencia: '',
      },
    ]);
  }

  metodoPagoIcon(metodo: MetodoPago): string {
    switch (metodo) {
      case MetodoPago.Efectivo:
        return 'payments';
      case MetodoPago.YapePlin:
        return 'smartphone';
      case MetodoPago.Tarjeta:
        return 'credit_card';
      default:
        return 'account_balance';
    }
  }

  agregarPago(): void {
    const usados = new Set(this.pagos().map(p => p.metodoPago));
    const metodo =
      this.metodoPagoOpciones.find(m => !usados.has(m)) ?? MetodoPago.Efectivo;
    const monto = Math.max(0, this.montoPendiente());
    this.pagos.update(items => [
      ...items,
      { metodoPago: metodo, monto, referencia: '' },
    ]);
  }

  referenciaFaltante(pago: PagoLine): boolean {
    return pago.metodoPago !== MetodoPago.Efectivo && !pago.referencia.trim();
  }

  quitarPago(index: number): void {
    if (this.pagos().length <= 1) {
      return;
    }
    this.pagos.update(items => items.filter((_, i) => i !== index));
  }

  updatePago(index: number, patch: Partial<PagoLine>): void {
    this.pagos.update(items => {
      const current = { ...items[index], ...patch };
      if (patch.metodoPago === undefined) {
        return items.map((p, i) => (i === index ? current : p));
      }
      const rest = items.filter((_, i) => i !== index);
      const dupIndex = rest.findIndex(p => p.metodoPago === current.metodoPago);
      if (dupIndex === -1) {
        return items.map((p, i) => (i === index ? current : p));
      }
      return rest.map((p, i) =>
        i === dupIndex
          ? {
              ...p,
              monto: p.monto + current.monto,
              referencia: p.referencia || current.referencia,
            }
          : p
      );
    });
  }

  metodoPagoLabel(metodo: MetodoPago): string {
    const key =
      MetodoPago[metodo].charAt(0).toLowerCase() + MetodoPago[metodo].slice(1);
    return this.transloco.translate(`pos.checkout.${key}`);
  }

  // Cantidad sent to the backend is base units, unless a presentación was picked — then it's the
  // quantity in that presentación's own units (e.g. 2 Cajas), and the backend resolves the conversion.
  // Price is never sent: the backend always charges the catalog price.
  // An OTC line never carries the prescription; lines of an unclassified old draft keep it
  private buildDetalleRequests(): CreateVentaDetalleRequest[] {
    return this.cart().map(l => ({
      loteId: l.loteId,
      cantidad: l.presentacionVentaId ? l.cantidadEnPresentacion! : l.cantidad,
      presentacionVentaId: l.presentacionVentaId,
      descuentoPorcentaje: l.descuentoPorcentaje,
      descuentoMotivo: l.descuentoMotivo,
      recetaId:
        l.condicionVenta === CondicionVenta.VentaLibreOTC
          ? undefined
          : this.selectedRecetaId() || undefined,
    }));
  }

  // ── Process sale ────────────────────────────────────────
  procesarVenta(): void {
    if (!this.puedeProcesar()) {
      return;
    }

    const dialogData: ConfirmarVentaDialogData = {
      total: this.montoAPagar(),
      itemsCount: this.cart().length + (this.atencion() ? 1 : 0),
      clienteNombre:
        this.selectedCliente()?.nombreApellidos ??
        this.transloco.translate('pos.checkout.clienteEventual'),
      metodosPago: this.pagos().map(p => this.metodoPagoLabel(p.metodoPago)),
      montoPendiente: this.montoPendiente(),
      comprobanteTipo: this.transloco.translate(
        this.esFactura() ? 'pos.checkout.factura' : 'pos.checkout.boleta'
      ),
    };

    const ref = this.dialog.open(ConfirmarVentaDialogComponent, {
      width: '450px',
      data: dialogData,
    });
    ref.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.enviarVenta();
      }
    });
  }

  guardarPendiente(): void {
    if (!this.puedeGuardarPendiente()) {
      return;
    }

    this.guardandoPendiente.set(true);
    const continuandoId = this.continuandoVentaId();

    if (continuandoId) {
      this.ventaService
        .actualizarDetalles(continuandoId, {
          detalles: this.buildDetalleRequests(),
          clienteId: this.selectedCliente()?.id,
        })
        .subscribe({
          next: () => {
            this.guardandoPendiente.set(false);
            this.notifier.showSuccess(
              this.transloco.translate('pos.messages.ventaPendienteGuardada')
            );
            this.resetVenta();
            this.router.navigate(['/pos/nueva']);
          },
          error: (err: unknown) => {
            this.guardandoPendiente.set(false);
            this.notifier.showError(this.ventaErrorMessage(err));
          },
        });
      return;
    }

    const request: CreateVentaRequest = {
      clienteId: this.selectedCliente()?.id,
      sesionId: this.sesionId()!,
      detalles: this.buildDetalleRequests(),
      pagos: [],
      estado: EstadoVenta.Pendiente,
    };

    this.ventaService.crear(request).subscribe({
      next: res => {
        this.guardandoPendiente.set(false);
        this.notifier.showSuccess(
          this.transloco.translate('pos.messages.ventaPendienteGuardada')
        );
        this.persistPagosDraftForVenta(res.ventaId);
        this.resetVenta();
      },
      error: (err: unknown) => {
        this.guardandoPendiente.set(false);
        this.notifier.showError(this.ventaErrorMessage(err));
      },
    });
  }

  private enviarVenta(): void {
    this.procesando.set(true);

    const detalles = this.buildDetalleRequests();
    const pagosRequest = this.pagos().map(p => ({
      metodoPago: p.metodoPago,
      montoPagado: p.monto,
      referenciaOperacion: p.referencia.trim() || undefined,
    }));

    // Only charging carries the confirmation; parking a sale never does
    const recetaVerificada =
      this.requiereVerificacionReceta() && this.recetaVerificada();

    const continuandoId = this.continuandoVentaId();
    const venta$ = continuandoId
      ? this.ventaService.completar(continuandoId, {
          pagos: pagosRequest,
          detalles,
          clienteId: this.selectedCliente()?.id,
          aseguradoraId: this.selectedAseguradora()?.id,
          montoCubiertoSeguro: this.montoCubiertoRequest(),
          recetaVerificada,
          ...this.comprobanteRequest(),
        })
      : this.ventaService.crear({
          clienteId: this.selectedCliente()?.id,
          sesionId: this.sesionId()!,
          detalles,
          pagos: pagosRequest,
          aseguradoraId: this.selectedAseguradora()?.id,
          montoCubiertoSeguro: this.montoCubiertoRequest(),
          recetaVerificada,
          atencion: this.atencionRequest(),
          ...this.comprobanteRequest(),
        });

    venta$.subscribe({
      next: res => {
        this.procesando.set(false);
        localStorage.removeItem(this.draftKey);
        const dialogData: ComprobanteDialogData = {
          ventaId: res.ventaId,
          comprobante: res.comprobante,
          total: this.montoAPagar(),
          subtotal: this.subtotalSinIgv(),
          igv: this.igv(),
          metodosPago: this.pagos()
            .map(p => this.metodoPagoLabel(p.metodoPago))
            .join(', '),
          detalles: [...this.cart(), ...this.lineaServicio()].map(l => ({
            productoNombre: l.productoNombre,
            numeroLote: l.numeroLote,
            cantidad: l.cantidad,
            precioUnitario: l.precioUnitario,
            presentacionDescripcion: l.presentacionDescripcion,
            cantidadEnPresentacion: l.cantidadEnPresentacion,
          })),
          pagos: this.pagos().map(p => ({
            metodo: this.metodoPagoLabel(p.metodoPago),
            monto: p.monto,
          })),
          vuelto: this.cambioAEntregar(),
          descuento: this.cart().reduce((s, l) => s + (l.precioLista ? (l.precioLista - l.precioUnitario) * l.cantidad : 0), 0),
          // A factura is addressed to the company, not to the patient
          clienteNombre:
            (this.esFactura() ? res.comprobante?.clienteNombre : null) ??
            this.selectedCliente()?.nombreApellidos ??
            this.transloco.translate('pos.checkout.clienteEventual'),
          cajeroNombre: this.authService.currentUser()?.fullName ?? null,
          fecha: new Date(),
        };
        const ref = this.dialog.open(ComprobanteDialogComponent, {
          width: '500px',
          data: dialogData,
          disableClose: true,
        });
        ref.afterClosed().subscribe((action: string) => {
          this.resetVenta();
          if (action === 'volver') {
            this.router.navigate(['/pos']);
          } else {
            this.router.navigate(['/pos/nueva']);
          }
        });
      },
      error: (err: unknown) => {
        this.procesando.set(false);
        this.mostrarVerificacionSiElServidorLaPide(err);
        this.notifier.showError(this.ventaErrorMessage(err));
      },
    });
  }

  // The backend is the source of truth: if it asks for the confirmation the POS did not offer (stale rule or old draft), offer it now
  private mostrarVerificacionSiElServidorLaPide(err: unknown): void {
    if (
      err instanceof HttpErrorResponse &&
      err.error?.code === VERIFICACION_RECETA_REQUERIDA
    ) {
      this.exigirRegistroReceta.set(false);
      this.verificacionPedidaPorServidor.set(true);
    }
  }

  // A boleta is the backend default, so only a factura sends the new fields
  private comprobanteRequest(): Pick<
    CreateVentaRequest,
    'tipoComprobante' | 'clienteFactura'
  > {
    if (!this.esFactura()) return {};
    const { ruc, razonSocial, direccion } = this.facturaForm.getRawValue();
    return {
      tipoComprobante: TipoComprobante.Factura,
      clienteFactura: {
        ruc,
        razonSocial: razonSocial.trim(),
        direccion: direccion.trim() || undefined,
      },
    };
  }

  private atencionRequest(): AtencionPendiente['datos'] | undefined {
    const atencion = this.atencion();
    if (!atencion) return undefined;
    return this.aplicaCompraAhora()
      ? { ...atencion.datos, loteId: this.loteAplicadoElegido() }
      : atencion.datos;
  }

  // The service as one more line of the printed receipt
  private lineaServicio(): CartLine[] {
    const atencion = this.atencion();
    return atencion
      ? [
          {
            loteId: '',
            productoNombre: atencion.servicioNombre,
            numeroLote: '',
            cantidadDisponible: 1,
            cantidad: 1,
            precioUnitario: atencion.precio,
          },
        ]
      : [];
  }

  private montoCubiertoRequest(): number | undefined {
    return this.selectedAseguradora()
      ? (this.montoCubiertoValue() ?? undefined)
      : undefined;
  }

  private ventaErrorMessage(
    err: unknown,
    fallbackKey = 'pos.messages.ventaError'
  ): string {
    const code: unknown =
      err instanceof HttpErrorResponse ? err.error?.code : undefined;
    const key = typeof code === 'string' ? VENTA_ERROR_KEYS[code] : undefined;
    return mensajeStockSinRegistro(err, this.transloco) ?? this.transloco.translate(key ?? fallbackKey);
  }

  private resetVenta(): void {
    this.atencion.set(null);
    this.loteAplicado.set('');
    this.cart.set([]);
    this.resetPagos();
    this.tipoComprobante.set(TipoComprobante.Boleta);
    this.facturaForm.reset();
    this.limpiarCliente();
    this.seguroForm.reset();
    this.selectedAseguradora.set(null);
    this.seguroExpanded.set(false);
    this.selectedLote.set(null);
    this.selectedMedicamentoId.set(null);
    this.loteOptions.set([]);
    this.presentacionOptions.set([]);
    this.selectedPresentacionId.set('');
    this.limpiarReceta();
    this.activeTab.set('buscar');
    this.continuandoVentaId.set(null);
    this.recetaVerificada.set(false);
    this.verificacionPedidaPorServidor.set(false);
  }
}
