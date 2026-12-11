import { HttpErrorResponse } from '@angular/common/http';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { of, Subject } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { Opcion, Transferencia } from '../models/transferencia.model';
import { TransferenciaService } from '../services/transferencia.service';
import { TransferenciaDetailComponent } from './transferencia-detail.component';

describe('TransferenciaDetailComponent - detalle posterior al despacho', () => {
  for (const estado of ['En_Transito', 'Completada'] as const) {
    it('separa el resumen, los lotes y las acciones en ' + estado, async () => {
      const datos: Transferencia = {
        id: 'pedido',
        transferenciaOriginalId: null,
        retornoId: null,
        estadoRetorno: null,
        estadoLogistico: estado,
        sucursalOrigenId: 'o',
        sucursalOrigenNombre: 'Origen',
        sucursalDestinoId: 'd',
        sucursalDestinoNombre: 'Destino',
        sucursalIniciadoraId: 'd',
        venceEl: null,
        motivoCierre: null,
        solicitud: [
          {
            productoId: 'p',
            producto: 'Paracetamol',
            presentacionId: 'c',
            presentacion: 'Caja',
            unidadesPorPresentacion: 50,
            solicitada: 16,
            aceptada: 10,
          },
        ],
        detalles: [
          {
            loteId: 'l',
            numeroLote: 'LTPC001',
            cantidadEnviada: 500,
            cantidadRecibida: estado === 'Completada' ? 500 : 0,
          },
        ],
      };
      TestBed.configureTestingModule({
        imports: [TransferenciaDetailComponent],
        providers: [
          provideRouter([]),
          provideTranslocoTesting(),
          provideNoopAnimations(),
          {
            provide: AuthService,
            useValue: { sucursalId: () => 'd', hasPermission: () => true },
          },
          { provide: ErrorNotifierService, useValue: {} },
          {
            provide: TransferenciaService,
            useValue: { detalle: () => of(datos) },
          },
          {
            provide: ActivatedRoute,
            useValue: {
              snapshot: {
                paramMap: convertToParamMap({ id: 'pedido' }),
                queryParamMap: convertToParamMap({}),
              },
            },
          },
        ],
      });
      const fixture = TestBed.createComponent(TransferenciaDetailComponent);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      const root: HTMLElement = fixture.nativeElement;
      const resumen = root.querySelector(
        'section[aria-labelledby="medicamentos-solicitados"]'
      );
      const lotes = root.querySelector(
        'section[aria-labelledby="lotes-despachados"]'
      );
      expect(resumen?.textContent).toContain('Paracetamol');
      expect(resumen?.textContent).not.toContain('LTPC001');
      expect(lotes?.querySelector('td.mat-column-lote')?.textContent).toContain(
        'LTPC001'
      );
      expect(
        lotes?.querySelector('td.mat-column-pendientes')?.textContent?.trim()
      ).toBe(estado === 'Completada' ? '0' : '500');
      expect(!!lotes?.querySelector('input')).toBe(estado === 'En_Transito');
      expect(!!root.querySelector('.sofia-detail-card button')).toBe(
        estado === 'Completada'
      );
    });
  }
});

describe('TransferenciaDetailComponent - búsqueda de presentaciones', () => {
  const caja: Opcion = {
    id: 'caja',
    productoId: 'producto',
    nombre: 'Demo - Caja',
    cantidad: 10,
  };
  function setup() {
    const api = jasmine.createSpyObj<TransferenciaService>(
      'TransferenciaService',
      ['opciones', 'disponible', 'crear', 'despachar']
    );
    api.opciones.and.returnValue(of([]));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideTranslocoTesting(),
        { provide: TransferenciaService, useValue: api },
        { provide: AuthService, useValue: {} },
        { provide: ErrorNotifierService, useValue: {} },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({}),
              queryParamMap: convertToParamMap({ modo: 'pedido' }),
            },
          },
        },
      ],
    });
    const component = TestBed.runInInjectionContext(
      () => new TransferenciaDetailComponent()
    );
    return { component, api };
  }
  it('solo permite despachar cuando cada producto cubre sus presentaciones aceptadas en unidades base', () => {
    const { component, api } = setup();
    component.datos.set({
      id: 'pedido',
      transferenciaOriginalId: null,
      retornoId: null,
      estadoRetorno: null,
      estadoLogistico: 'Aprobada',
      sucursalOrigenId: 'o',
      sucursalOrigenNombre: 'Origen',
      sucursalDestinoId: 'd',
      sucursalDestinoNombre: 'Destino',
      sucursalIniciadoraId: 'd',
      venceEl: null,
      motivoCierre: null,
      detalles: [],
      solicitud: [
        {
          productoId: 'p',
          producto: 'PANADOL',
          presentacionId: 'b',
          presentacion: 'Blister',
          unidadesPorPresentacion: 10,
          solicitada: 1,
          aceptada: 1,
        },
        {
          productoId: 'q',
          producto: 'PARACETAMOL',
          presentacionId: 'c',
          presentacion: 'Caja',
          unidadesPorPresentacion: 50,
          solicitada: 16,
          aceptada: 10,
        },
      ],
    });
    component.lotes.set([
      { id: 'lp', nombre: 'LP', cantidad: 100 },
      { id: 'lq', nombre: 'LQ', cantidad: 1002 },
    ]);
    function asignar(producto: string, lote: string, cantidad: number) {
      component.form.patchValue({ producto, lote, cantidad });
      component.asignar();
    }
    asignar('p', 'lp', 1);
    asignar('q', 'lq', 9);
    expect(component.balanceDespacho().map(total => total.pendiente)).toEqual([
      9, 491,
    ]);
    component.despachar();
    expect(api.despachar).not.toHaveBeenCalled();
    asignar('p', 'lp', 11);
    asignar('q', 'lq', 499);
    expect(component.despachoCompleto()).toBeFalse();
    asignar('p', 'lp', 10);
    asignar('q', 'lq', 500);
    expect(component.despachoCompleto()).toBeTrue();
    component.quitarLote('lp');
    expect(component.despachoCompleto()).toBeFalse();
  });
  it('busca al escribir, ignora una respuesta anterior y señala que no hay coincidencias', fakeAsync(() => {
    const { component, api } = setup();
    const anterior = new Subject<Opcion[]>();
    api.opciones.and.returnValues(anterior, of([]));
    component.form.controls.presentacion.setValue('De');
    tick(300);
    component.form.controls.presentacion.setValue('Otro');
    anterior.next([caja]);
    tick(300);
    expect(api.opciones).toHaveBeenCalledWith('presentaciones', 'Otro');
    expect(component.opciones()).toEqual([]);
    expect(component.sinCoincidencias()).toBeTrue();
  }));
  it('solo permite agregar una presentación seleccionada con stock de la sucursal de origen', fakeAsync(() => {
    const { component, api } = setup();
    api.opciones.and.returnValue(of([caja]));
    api.disponible.and.returnValue(
      of({ disponibleBase: 30, unidadesPorPresentacion: 10 })
    );
    component.form.controls.sede.setValue('sede-origen');
    component.form.controls.presentacion.setValue('Demo');
    tick(300);
    expect(component.opciones()).toEqual([caja]);
    component.agregar();
    expect(component.lineas()).toEqual([]);
    expect(component.form.controls.presentacion.value).toBe('Demo');
    component.form.controls.presentacion.setValue(caja);
    expect(api.disponible).toHaveBeenCalledWith(
      'sede-origen',
      'producto',
      'caja'
    );
    expect(component.restante()).toBe(3);
    component.agregar();
    expect(component.lineas().length).toBe(1);
    expect(component.lineas()[0].cantidad.value).toBe(1);
    expect(component.form.controls.presentacion.value).toBe('');
    expect(component.form.controls.sede.value).toBe('sede-origen');
    expect(component.disponible()).toBeNull();
  }));
  it('envía sin presentación la cantidad elegida en unidades', () => {
    const { component, api } = setup();
    api.disponible.and.returnValue(
      of({ disponibleBase: 20, unidadesPorPresentacion: 1 })
    );
    api.crear.and.returnValue(new Subject<string>());
    component.form.controls.sede.setValue('origen');
    component.form.controls.presentacion.setValue({
      id: 'producto',
      productoId: 'producto',
      nombre: 'Demo - Tableta',
      cantidad: 1,
    });
    expect(api.disponible).toHaveBeenCalledWith('origen', 'producto', null);
    component.form.controls.cantidad.setValue(5);
    component.agregar();
    component.crear();
    expect(api.crear).toHaveBeenCalledOnceWith('origen', true, [
      { productoId: 'producto', presentacionId: null, cantidad: 5 },
    ]);
  });
  it('descuenta lo agregado en otra forma y solo admite presentaciones enteras', () => {
    const { component, api } = setup();
    component.form.controls.sede.setValue('origen');
    api.disponible.and.returnValue(
      of({ disponibleBase: 283, unidadesPorPresentacion: 1 })
    );
    component.form.controls.presentacion.setValue({
      id: 'producto',
      productoId: 'producto',
      nombre: 'Demo - Unidad',
      cantidad: 1,
    });
    component.agregar();
    api.disponible.and.returnValue(
      of({ disponibleBase: 283, unidadesPorPresentacion: 10 })
    );
    component.form.controls.presentacion.setValue(caja);
    expect(component.restante()).toBe(28);
    expect(component.sueltas()).toBe(2);
    component.form.controls.cantidad.setValue(1.5);
    component.agregar();
    expect(component.lineas().length).toBe(1);
    component.form.controls.cantidad.setValue(28);
    component.agregar();
    const [unidades, cajas] = component.lineas();
    expect(component.lineasValidas()).toBeTrue();
    unidades.cantidad.setValue(4);
    component.revalidar();
    expect(cajas.cantidad.valid).toBeFalse();
    expect(component.maximo(cajas)).toBe(27);
  });
  it('suma 1 + 9 en una fila, respeta el stock y envía el total editado', () => {
    const { component, api } = setup();
    api.disponible.and.returnValue(
      of({ disponibleBase: 100, unidadesPorPresentacion: 10 })
    );
    api.crear.and.returnValue(new Subject<string>());
    component.form.controls.sede.setValue('origen');
    component.form.controls.presentacion.setValue(caja);
    component.agregar();
    component.form.controls.presentacion.setValue(caja);
    expect(component.restante()).toBe(9);
    component.form.controls.cantidad.setValue(10);
    component.agregar();
    expect(component.lineas()[0].cantidad.value).toBe(1);
    component.form.controls.cantidad.setValue(9);
    component.agregar();
    expect(component.lineas().length).toBe(1);
    const control = component.lineas()[0].cantidad;
    expect(control.value).toBe(10);
    for (const invalida of [11, 0, -1]) {
      control.setValue(invalida);
      component.crear();
      expect(api.crear).not.toHaveBeenCalled();
    }
    control.setValue(7);
    component.crear();
    expect(api.crear).toHaveBeenCalledOnceWith('origen', true, [
      { productoId: 'producto', presentacionId: caja.id, cantidad: 7 },
    ]);
  });
});

describe('TransferenciaDetailComponent - errores del servidor', () => {
  function mostrar(codigo: string | undefined): jasmine.Spy {
    const showServerError = jasmine.createSpy('showServerError');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: TranslocoService, useValue: { translate: (key: string) => key } },
        { provide: TransferenciaService, useValue: { opciones: () => of([]) } },
        { provide: AuthService, useValue: {} },
        { provide: ErrorNotifierService, useValue: { showServerError } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({}),
              queryParamMap: convertToParamMap({ modo: 'pedido' }),
            },
          },
        },
      ],
    });
    const component = TestBed.runInInjectionContext(
      () => new TransferenciaDetailComponent()
    );
    const err = new HttpErrorResponse({ status: 400, error: { code: codigo } });
    (component as unknown as { error: (e: unknown) => void }).error(err);
    return showServerError;
  }

  it('traduce un código de acceso denegado', () => {
    expect(mostrar('Transferencia.Forbidden')).toHaveBeenCalledWith(
      jasmine.anything(),
      'transferencias.messages.sinAcceso'
    );
  });

  it('traduce un retorno duplicado', () => {
    expect(mostrar('Transferencia.RetornoDuplicado')).toHaveBeenCalledWith(
      jasmine.anything(),
      'transferencias.messages.retornoDuplicado'
    );
  });

  it('usa el mensaje genérico con un código desconocido', () => {
    expect(mostrar('Otro.Error')).toHaveBeenCalledWith(
      jasmine.anything(),
      'transferencias.messages.errorGeneric'
    );
  });
});