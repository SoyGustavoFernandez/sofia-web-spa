import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  FormBuilder,
  FormControl,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  EMPTY,
  Observable,
  catchError,
  finalize,
  switchMap,
  timer,
} from 'rxjs';
import {
  TranslocoModule,
  TranslocoService,
  provideTranslocoScope,
} from '@jsverse/transloco';
import { MaterialModule } from '@shared/material.module';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { AuthService } from '@core/auth/auth.service';
import { TransferenciaService } from '../services/transferencia.service';
import { Opcion, Transferencia } from '../models/transferencia.model';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

// Backend error code -> key of transferencias.messages
const MENSAJES_ERROR: Record<string, string> = {
  'Transferencia.StockInsuficiente': 'stockNoDisponible',
  'Transferencia.EstadoLogistico': 'estadoNoValido',
  'Transferencia.Detalles': 'detalleInvalido',
  'Transferencia.Forbidden': 'sinAcceso',
  'Transferencia.NotFound': 'noEncontrada',
  'Transferencia.RetornoDuplicado': 'retornoDuplicado',
  'Transferencia.RetornoInvalido': 'retornoInvalido',
  'Transferencia.RetornoVacio': 'retornoVacio',
  'Transferencia.CierreInvalido': 'cierreInvalido',
  'Transferencia.EmpleadoReceptorId': 'receptorObligatorio',
  'Transferencia.Recepcion': 'recepcionInvalida',
  'Transferencia.Motivo': 'motivoObligatorio',
  'Transferencia.SucursalDestino': 'sucursalInvalida',
  'Transferencia.Linea.Invalida': 'lineaInvalida',
  'Transferencia.Reserva.Invalida': 'reservaInvalida',
  'Transferencia.Reserva.ReduccionInvalida': 'reservaReduccionInvalida',
  'Transferencia.SucursalDestinoNotFound': 'sucursalDestinoNoExiste',
  'Transferencia.ProductoNotFound': 'productoNoExiste',
  'Transferencia.PresentacionNotFound': 'presentacionNoExiste',
};

@Component({
  standalone: true,
  imports: [ConfirmarDirective, 
    PageHeaderComponent,
    DatePipe,
    RouterLink,
    ReactiveFormsModule,
    MaterialModule,
    TranslocoModule,
  ],
  providers: [provideTranslocoScope('transferencias')],
  templateUrl: './transferencia-detail.component.html',
  styleUrl: './transferencia-detail.component.scss',
})
export class TransferenciaDetailComponent {
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(TransferenciaService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly i18n = inject(TranslocoService);
  readonly id = this.route.snapshot.paramMap.get('id');
  readonly pedido = this.route.snapshot.queryParamMap.get('modo') !== 'envio';
  readonly datos = signal<Transferencia | null>(null);
  readonly ocupado = signal(false);
  readonly columnasLineas = ['medicamento', 'cantidad', 'acciones'];
  readonly columnasLotes = ['lote', 'enviadas', 'recibidas', 'pendientes'];
  readonly columnasRecepcion = [...this.columnasLotes, 'entrega'];
  readonly columnasDespacho = ['medicamento', 'lote', 'cantidad', 'acciones'];
  readonly columnasSolicitud = [
    'medicamento',
    'presentacion',
    'solicitada',
    'aceptada',
  ];
  readonly sedes = signal<Opcion[]>([]);
  readonly opciones = signal<Opcion[]>([]);
  // Free stock of the selected product and size of the selected option, both in base units
  readonly disponible = signal<{ base: number; factor: number } | null>(null);
  readonly lineas = signal<
    {
      id: string;
      productoId: string;
      presentacionId: string | null;
      nombre: string;
      cantidad: FormControl<number>;
      factor: number;
      // Null for the saved lines being edited, whose quantity cannot be typed
      stockBase: number | null;
    }[]
  >([]);
  readonly lotes = signal<Opcion[]>([]);
  readonly asignados = signal<
    {
      loteId: string;
      nombre: string;
      producto: string;
      productoId: string;
      cantidad: number;
    }[]
  >([]);
  readonly balanceDespacho = computed(() => {
    const totales = new Map<
      string,
      { nombre: string; requeridas: number; asignadas: number }
    >();
    for (const linea of this.datos()?.solicitud ?? []) {
      if (linea.aceptada <= 0) continue;
      const total = totales.get(linea.productoId) ?? {
        nombre: linea.producto,
        requeridas: 0,
        asignadas: 0,
      };
      total.requeridas += linea.aceptada * linea.unidadesPorPresentacion;
      totales.set(linea.productoId, total);
    }
    for (const lote of this.asignados()) {
      const total = totales.get(lote.productoId);
      if (total) total.asignadas += lote.cantidad;
    }
    return Array.from(totales, ([id, total]) => ({
      id,
      ...total,
      requeridas: Number(total.requeridas.toFixed(8)),
      asignadas: Number(total.asignadas.toFixed(4)),
      pendiente: Number((total.requeridas - total.asignadas).toFixed(8)),
    }));
  });
  readonly despachoCompleto = computed(
    () =>
      this.balanceDespacho().length > 0 &&
      this.balanceDespacho().every(item => item.pendiente === 0)
  );
  readonly cantidades = new Map<string, FormControl<number | null>>();
  readonly form = inject(FormBuilder).nonNullable.group({
    sede: '',
    presentacion: new FormControl<string | Opcion>('', { nonNullable: true }),
    cantidad: 1,
    motivo: '',
    producto: '',
    lote: '',
  });
  readonly sinCoincidencias = signal(false);
  readonly mostrarPresentacion = (valor: string | Opcion | null) =>
    typeof valor === 'string' ? valor : (valor?.nombre ?? '');
  private version = 0;
  // A line is identified by its presentation, or by the product when it is in base units
  claveLinea(linea: { productoId: string; presentacionId: string | null }) {
    return linea.presentacionId ?? linea.productoId;
  }
  private destino(opcion: Opcion) {
    const productoId = opcion.productoId ?? opcion.id;
    return {
      productoId,
      presentacionId: opcion.id === productoId ? null : opcion.id,
    };
  }
  private solicitadas() {
    return this.lineas().map(({ productoId, presentacionId, cantidad }) => ({
      productoId,
      presentacionId,
      cantidad: cantidad.value,
    }));
  }
  constructor() {
    this.form.controls.presentacion.valueChanges
      .pipe(
        switchMap(valor => {
          this.version++;
          this.disponible.set(null);
          this.opciones.set([]);
          this.sinCoincidencias.set(false);
          if (typeof valor !== 'string') {
            this.calcular();
            return EMPTY;
          }
          const texto = valor.trim();
          if (!texto) return EMPTY;
          return timer(300).pipe(
            switchMap(() => this.api.opciones('presentaciones', texto)),
            catchError(err => {
              this.error(err);
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed()
      )
      .subscribe(items => {
        this.opciones.set(items);
        this.sinCoincidencias.set(items.length === 0);
      });
    if (this.id) {
      this.cargar();
    } else {
      this.api.opciones('sucursales').subscribe({
        next: items => this.sedes.set(items),
        error: err => this.error(err),
      });
    }
  }
  private cargar() {
    this.api.detalle(this.id!).subscribe({
      next: datos => {
        this.cantidades.clear();
        this.asignados.set([]);
        this.lotes.set([]);
        this.form.controls.motivo.reset();
        for (const linea of datos.solicitud ?? [])
          this.cantidades.set(
            this.claveLinea(linea),
            new FormControl(linea.solicitada)
          );
        for (const lote of datos.detalles)
          this.cantidades.set(
            lote.loteId,
            new FormControl(lote.cantidadEnviada - (lote.cantidadRecibida ?? 0))
          );
        this.editando.set(false);
        this.datos.set(datos);
      },
      error: err => this.error(err),
    });
  }
  calcular() {
    const { presentacion, sede } = this.form.getRawValue();
    const token = ++this.version;
    this.disponible.set(null);
    if (typeof presentacion === 'string' || !sede) return;
    const { productoId, presentacionId } = this.destino(presentacion);
    this.api
      .disponible(
        this.editando() ? sede : this.pedido ? sede : this.auth.sucursalId()!,
        productoId,
        presentacionId
      )
      .subscribe({
        next: saldo => {
          if (token === this.version)
            this.disponible.set({
              base:
                saldo.disponibleBase +
                (this.editando() ? this.reservado(productoId) : 0),
              factor: saldo.unidadesPorPresentacion,
            });
        },
        error: err => this.error(err),
      });
  }
  private reservado(productoId: string) {
    return (this.datos()?.solicitud ?? [])
      .filter(linea => linea.productoId === productoId)
      .reduce(
        (total, linea) =>
          total + linea.aceptada * linea.unidadesPorPresentacion,
        0
      );
  }
  // Stock left once every line of the same product, in any presentation, is discounted
  private libreBase(productoId: string, stockBase: number, excluir?: string) {
    const usado = this.lineas()
      .filter(item => item.productoId === productoId && item.id !== excluir)
      .reduce(
        (total, item) => total + (item.cantidad.value || 0) * item.factor,
        0
      );
    return Math.max(0, Number((stockBase - usado).toFixed(4)));
  }
  // Presentations are only moved whole; base units may have decimals
  private completas(libre: number, factor: number, entera: boolean) {
    return entera
      ? Math.floor(Number((libre / factor).toFixed(8)))
      : Number((libre / factor).toFixed(4));
  }
  private seleccion() {
    const opcion = this.form.controls.presentacion.value;
    const saldo = this.disponible();
    if (typeof opcion === 'string' || !saldo) return null;
    const { productoId, presentacionId } = this.destino(opcion);
    return {
      ...saldo,
      entera: presentacionId !== null,
      libre: this.libreBase(productoId, saldo.base),
    };
  }
  esPresentacion() {
    return this.seleccion()?.entera ?? false;
  }
  restante() {
    const actual = this.seleccion();
    return actual
      ? this.completas(actual.libre, actual.factor, actual.entera)
      : 0;
  }
  sueltas() {
    const actual = this.seleccion();
    return actual?.entera
      ? Number((actual.libre - this.restante() * actual.factor).toFixed(4))
      : 0;
  }
  cantidadAgregable(cantidad: number) {
    return (
      cantidad > 0 &&
      cantidad <= this.restante() &&
      (!this.esPresentacion() || Number.isInteger(cantidad))
    );
  }
  maximo(linea: {
    id: string;
    productoId: string;
    presentacionId: string | null;
    factor: number;
    stockBase: number | null;
  }) {
    return this.completas(
      this.libreBase(linea.productoId, linea.stockBase ?? 0, linea.id),
      linea.factor,
      linea.presentacionId !== null
    );
  }
  // Every quantity depends on the others of the same product
  revalidar() {
    for (const linea of this.lineas()) linea.cantidad.updateValueAndValidity();
  }
  lineasValidas() {
    return (
      this.lineas().length > 0 &&
      this.lineas().every(item => item.cantidad.valid)
    );
  }
  agregar() {
    const { presentacion: producto, cantidad } = this.form.getRawValue();
    if (typeof producto === 'string' || !this.cantidadAgregable(cantidad))
      return;
    const saldo = this.disponible()!;
    const previa = this.lineas().find(item => item.id === producto.id);
    const datos = {
      id: producto.id,
      ...this.destino(producto),
      factor: saldo.factor,
      stockBase: saldo.base,
    };
    const valida: ValidatorFn = control =>
      datos.presentacionId !== null && !Number.isInteger(control.value)
        ? { entera: true }
        : control.value > this.maximo(datos)
          ? { max: true }
          : null;
    const linea = {
      ...datos,
      nombre: producto.nombre,
      cantidad: new FormControl((previa?.cantidad.value ?? 0) + cantidad, {
        nonNullable: true,
        validators: [Validators.required, Validators.min(0.0001), valida],
      }),
    };
    this.lineas.update(items =>
      previa
        ? items.map(item => (item === previa ? linea : item))
        : [...items, linea]
    );
    this.revalidar();
    this.form.controls.presentacion.reset();
    this.form.controls.cantidad.reset();
  }
  quitar(id: string) {
    this.lineas.update(items => items.filter(item => item.id !== id));
    this.revalidar();
  }
  readonly editando = signal(false);
  editarSolicitud(datos: Transferencia) {
    this.editando.set(true);
    this.form.controls.sede.setValue(datos.sucursalOrigenId);
    this.disponible.set(null);
    this.form.controls.presentacion.reset();
    this.lineas.set(
      (datos.solicitud ?? []).map(linea => ({
        id: this.claveLinea(linea),
        productoId: linea.productoId,
        presentacionId: linea.presentacionId,
        nombre: linea.producto + ' · ' + linea.presentacion,
        factor: linea.unidadesPorPresentacion,
        stockBase: null,
        cantidad: new FormControl(
          datos.estadoLogistico === 'Aprobada'
            ? linea.aceptada
            : linea.solicitada,
          { nonNullable: true }
        ),
      }))
    );
  }
  guardarEdicion() {
    if (this.ocupado() || !this.lineasValidas()) return;
    this.ejecutar(this.api.modificar(this.id!, this.solicitadas()));
  }
  crear() {
    if (
      this.ocupado() ||
      !this.lineasValidas() ||
      !this.form.controls.sede.value
    )
      return;
    this.ocupado.set(true);
    this.api
      .crear(this.form.controls.sede.value, this.pedido, this.solicitadas())
      .pipe(finalize(() => this.ocupado.set(false)))
      .subscribe({
        next: id => void this.router.navigate(['/transferencias', id]),
        error: err => this.error(err),
      });
  }
  solicitarRetorno() {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.api
      .retorno(this.id!)
      .pipe(finalize(() => this.ocupado.set(false)))
      .subscribe({ next: () => this.cargar(), error: err => this.error(err) });
  }
  aceptar(datos: Transferencia) {
    this.ejecutar(
      this.api.aceptar(
        datos.id,
        (datos.solicitud ?? []).map(linea => ({
          productoId: linea.productoId,
          presentacionId: linea.presentacionId,
          cantidad: this.cantidades.get(this.claveLinea(linea))?.value ?? 0,
        }))
      )
    );
  }
  buscarLotes() {
    const producto = this.form.controls.producto.value;
    const token = ++this.version;
    this.lotes.set([]);
    this.form.controls.lote.reset();
    this.api.opciones('lotes', '', producto).subscribe({
      next: items => {
        if (token === this.version) this.lotes.set(items);
      },
      error: err => this.error(err),
    });
  }
  asignar() {
    const { lote, cantidad, producto } = this.form.getRawValue();
    const item = this.lotes().find(opcion => opcion.id === lote);
    if (!item || cantidad <= 0 || cantidad > (item.cantidad ?? 0)) return;
    if (!this.balanceDespacho().some(total => total.id === producto)) return;
    this.asignados.update(items => [
      ...items.filter(linea => linea.loteId !== lote),
      {
        loteId: lote,
        productoId: producto,
        cantidad,
        nombre: item.nombre,
        producto:
          this.datos()?.solicitud?.find(linea => linea.productoId === producto)
            ?.producto ?? '',
      },
    ]);
  }
  quitarLote(id: string) {
    this.asignados.update(items => items.filter(item => item.loteId !== id));
  }
  despachar() {
    if (!this.datos()?.transferenciaOriginalId && !this.despachoCompleto())
      return;
    this.ejecutar(
      this.api.despachar(
        this.id!,
        this.asignados().map(({ loteId, cantidad }) => ({ loteId, cantidad }))
      )
    );
  }
  recibir(datos: Transferencia) {
    this.ejecutar(
      this.api.recibir(
        datos.id,
        datos.detalles.map(lote => ({
          loteId: lote.loteId,
          cantidadRecibida: this.cantidades.get(lote.loteId)?.value ?? 0,
        }))
      )
    );
  }
  cerrar(accion: 'cancelar' | 'cerrar-diferencia') {
    const motivo = this.form.controls.motivo.value.trim();
    if (motivo) this.ejecutar(this.api.cerrar(this.id!, accion, motivo));
  }
  private ejecutar(operacion: Observable<void>) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    operacion.subscribe({
      next: () => {
        this.notifier.showSuccess(
          this.i18n.translate('transferencias.flujo.guardado')
        );
        this.datos.set(null);
        this.ocupado.set(false);
        this.cargar();
      },
      error: err => {
        this.ocupado.set(false);
        this.error(err);
      },
    });
  }
  private error(err: unknown) {
    if (err instanceof HttpErrorResponse) {
      const clave = MENSAJES_ERROR[err.error?.code];
      if (clave) {
        this.notifier.showServerError(
          err,
          this.i18n.translate('transferencias.messages.' + clave)
        );
        return;
      }
    }
    this.notifier.showServerError(
      err,
      this.i18n.translate('transferencias.messages.errorGeneric')
    );
  }
}
