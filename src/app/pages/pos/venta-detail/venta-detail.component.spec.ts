import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { EMPTY, of } from 'rxjs';
import { environment } from '@environment/environment';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { AuthService } from '@core/auth/auth.service';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { AnularVentaDialogComponent } from '../dialogs/anular-venta-dialog/anular-venta-dialog.component';
import { ComprobanteDialogData } from '../dialogs/comprobante-dialog/comprobante-dialog.component';
import { VentaConDetalle } from '../models/venta.model';
import { VentaDetailComponent } from './venta-detail.component';

const BASE = `${environment.api.baseurl}/api/v1/ventas`;

function venta(overrides: Partial<VentaConDetalle> = {}): VentaConDetalle {
  return {
    id: 'venta-1',
    codigoVenta: 'B001-00000011',
    fechaHora: '2026-09-30T10:00:00Z',
    total: 50,
    estado: 'Completada',
    motivoAnulacion: null,
    empleadoNombre: 'Cajero QA',
    clienteId: null,
    clienteNombre: null,
    clienteDocumento: null,
    clienteTipoDocumento: null,
    detalles: [
      {
        id: 'a',
        loteId: 'l-a',
        productoNombre: 'A',
        numeroLote: 'LA',
        cantidad: 3,
        precioUnitario: 10,
        subtotal: 30,
        cantidadDevuelta: 1,
      },
      {
        id: 'b',
        loteId: 'l-b',
        productoNombre: 'B',
        numeroLote: 'LB',
        cantidad: 2,
        precioUnitario: 10,
        subtotal: 20,
        cantidadDevuelta: 0,
      },
    ],
    comprobante: {
      tipo: 'Boleta',
      numero: 'B001-00000011',
      estadoAceptacion: 'NoEnviado',
      urlVerificacion: null,
      urlXml: null,
      urlCdr: null,
      emisorRazonSocial: 'Botica QA',
      emisorRuc: '20212971893',
      sucursalDireccion: 'Av. Arequipa 123',
      clienteTipoDocumento: '1',
      clienteNumeroDocumento: '45781236',
      clienteNombre: 'Juan Perez',
    },
    pagos: [],
    devoluciones: [],
    recetaVerificadaPor: null,
    recetaVerificadaEn: null,
    ...overrides,
  };
}

function setup(
  data: VentaConDetalle,
  permisos: string[] = ['Devoluciones:ProcesarDevolucion', 'Ventas:Anular']
) {
  const auth = {
    hasPermission: (modulo: string, accion: string) =>
      permisos.includes(`${modulo}:${accion}`),
  };
  TestBed.configureTestingModule({
    imports: [VentaDetailComponent],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      provideNoopAnimations(),
      provideTranslocoTesting(),
      { provide: AuthService, useValue: auth },
      {
        provide: ActivatedRoute,
        useValue: {
          snapshot: { paramMap: convertToParamMap({ id: data.id }) },
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(VentaDetailComponent);
  const httpMock = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  httpMock.expectOne(`${BASE}/${data.id}`).flush(data);
  fixture.detectChanges();
  return { fixture, component: fixture.componentInstance, httpMock };
}

describe('VentaDetailComponent — returns', () => {
  it('offers Devolver on a completed, issued sale with units left when the user may process returns', () => {
    const { component } = setup(venta());
    expect(component.puedeDevolver()).toBeTrue();
  });

  it('hides Devolver without the ProcesarDevolucion permission', () => {
    const { component } = setup(venta(), ['Ventas:Anular']);
    expect(component.puedeDevolver()).toBeFalse();
  });

  it('hides Devolver when the sale is not Completada', () => {
    expect(
      setup(venta({ estado: 'Devuelta' })).component.puedeDevolver()
    ).toBeFalse();
    TestBed.resetTestingModule();
    expect(
      setup(venta({ estado: 'Pendiente' })).component.puedeDevolver()
    ).toBeFalse();
  });

  it('hides Devolver when the sale has no issued comprobante', () => {
    const { component } = setup(venta({ comprobante: null }));
    expect(component.puedeDevolver()).toBeFalse();
  });

  it('hides Devolver when every line was already returned', () => {
    const base = venta();
    const { component } = setup(
      venta({
        detalles: base.detalles.map(d => ({
          ...d,
          cantidadDevuelta: d.cantidad,
        })),
      })
    );
    expect(component.puedeDevolver()).toBeFalse();
  });

  it('hides Anular once the sale has returns and lists its credit notes', () => {
    const { component, fixture } = setup(
      venta({
        devoluciones: [
          {
            id: 'dev-1',
            fecha: '2026-09-30T11:00:00Z',
            numeroNotaCredito: 'BC01-00000001',
            montoReembolsado: 10,
            metodoReembolso: 'Efectivo',
          },
        ],
      })
    );
    expect(component.puedeAnular()).toBeFalse();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'BC01-00000001'
    );
  });

  it('links each credit note to the return only when the user can read returns', () => {
    const conDevolucion = venta({
      devoluciones: [
        {
          id: 'dev-1',
          fecha: '2026-09-30T11:00:00Z',
          numeroNotaCredito: 'BC01-00000001',
          montoReembolsado: 10,
          metodoReembolso: 'Efectivo',
        },
      ],
    });
    const puede = setup(conDevolucion, ['Devoluciones:Leer']);
    const enlace = (puede.fixture.nativeElement as HTMLElement).querySelector(
      '[data-testid="ver-devolucion"]'
    );
    expect(enlace?.getAttribute('href')).toBe('/devoluciones/dev-1');
    expect(enlace?.textContent?.trim()).toBe('BC01-00000001');
    TestBed.resetTestingModule();

    const noPuede = setup(conDevolucion, []);
    const html = noPuede.fixture.nativeElement as HTMLElement;
    expect(html.querySelector('[data-testid="ver-devolucion"]')).toBeNull();
    expect(html.textContent).toContain('BC01-00000001');
  });
});

describe('VentaDetailComponent — pending sale checkout', () => {
  const pendiente = () => venta({ estado: 'Pendiente', comprobante: null });

  it('offers Cobrar on a pending sale to a user who can create and update sales', () => {
    const { component, fixture } = setup(pendiente(), [
      'Ventas:Crear',
      'Ventas:Actualizar',
    ]);

    expect(component.puedeCobrar()).toBeTrue();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'pos.actions.cobrar'
    );
  });

  it('hides Cobrar when the user lacks Ventas:Actualizar or Ventas:Crear', () => {
    const sinActualizar = setup(pendiente(), ['Ventas:Crear']);
    expect(sinActualizar.component.puedeCobrar()).toBeFalse();
    expect(
      (sinActualizar.fixture.nativeElement as HTMLElement).textContent
    ).not.toContain('pos.actions.cobrar');
    TestBed.resetTestingModule();

    expect(
      setup(pendiente(), ['Ventas:Actualizar']).component.puedeCobrar()
    ).toBeFalse();
  });

  it('never offers Cobrar on a sale that is not pending', () => {
    expect(
      setup(venta(), [
        'Ventas:Crear',
        'Ventas:Actualizar',
      ]).component.puedeCobrar()
    ).toBeFalse();
  });
});

describe('VentaDetailComponent — prescription verification', () => {
  it('shows who verified the prescription and when', () => {
    const { fixture } = setup(
      venta({
        recetaVerificadaPor: 'Carla Cajera',
        recetaVerificadaEn: '2026-10-02T15:30:00Z',
      })
    );
    const texto = (fixture.nativeElement as HTMLElement).textContent;

    expect(texto).toContain('pos.ventasDetail.recetaVerificadaLabel');
    expect(texto).toContain('pos.ventasDetail.recetaVerificadaPor');
  });

  it('shows nothing about the prescription on a sale that needed no verification', () => {
    const { fixture } = setup(venta());

    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain(
      'recetaVerificada'
    );
  });
});

describe('VentaDetailComponent — void errors', () => {
  function anularCon(body: object) {
    const { component, fixture, httpMock } = setup(venta());
    const notifier = TestBed.inject(ErrorNotifierService);
    const showError = spyOn(notifier, 'showError');
    const dialogRef = {
      afterClosed: () => of('Error de cobro'),
    } as MatDialogRef<AnularVentaDialogComponent>;
    spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue(
      dialogRef
    );

    component.anular();
    httpMock
      .expectOne(`${BASE}/venta-1/anular`)
      .flush(body, { status: 400, statusText: 'Bad Request' });

    expect(component.anulando()).toBeFalse();
    // The billing section has its own spec
    httpMock.match(`${BASE}/venta-1/sunat`);
    httpMock.verify();
    return showError;
  }

  it('explains that voiding a charged sale needs the own open register', () => {
    expect(
      anularCon({ code: 'Venta.Anular.SinSesionAbierta' })
    ).toHaveBeenCalledOnceWith('pos.ventasDetail.anularSinSesionAbierta');
  });

  it('falls back to the generic void error for an unmapped code', () => {
    expect(anularCon({ code: 'Venta.Anular' })).toHaveBeenCalledOnceWith(
      'pos.ventasDetail.anularError'
    );
  });

  it('has the open-register message in Spanish and English', async () => {
    for (const lang of ['es', 'en']) {
      const pos = (await (await fetch(`/i18n/pos/${lang}.json`)).json()) as {
        ventasDetail: Record<string, string>;
      };
      expect(pos.ventasDetail['anularSinSesionAbierta'])
        .withContext(lang)
        .toBeTruthy();
    }
  });
});

describe('VentaDetailComponent — receipt', () => {
  it('offers reprinting the receipt of a completed sale', () => {
    expect(setup(venta()).component.puedeReimprimir()).toBeTrue();
  });

  it('does not offer reprinting the receipt of a voided sale', () => {
    const anulada = venta({
      estado: 'Anulada',
      comprobante: { ...venta().comprobante!, estadoAceptacion: 'Anulado' },
    });
    const { component } = setup(anulada);
    expect(component.puedeReimprimir()).toBeFalse();
    expect(component.estadoComprobanteLabel('Anulado')).toBe(
      'pos.estadoComprobante.Anulado'
    );
  });
});

describe('VentaDetailComponent — change and reprint data', () => {
  const detalles = [
    {
      id: 'a',
      loteId: 'l-a',
      productoNombre: 'Paracetamol E2E2',
      numeroLote: 'L-A',
      cantidad: 10,
      precioUnitario: 2.2,
      subtotal: 22,
      cantidadDevuelta: 0,
      presentacionVentaId: 'pres-1',
      presentacionDescripcion: 'Caja',
      cantidadEnPresentacion: 1,
    },
    {
      id: 'b',
      loteId: 'l-a',
      productoNombre: 'Paracetamol E2E2',
      numeroLote: 'L-A',
      cantidad: 2,
      precioUnitario: 2.5,
      subtotal: 5,
      cantidadDevuelta: 0,
    },
  ];
  const pagoEfectivo = {
    id: 'p1',
    metodoPago: 'Efectivo',
    montoPagado: 30,
    referenciaOperacion: null,
    fechaPago: '2026-09-30T10:00:00Z',
  };

  function reimprimir(data: VentaConDetalle): ComprobanteDialogData {
    const { component, fixture } = setup(data);
    const open = spyOn(
      fixture.debugElement.injector.get(MatDialog),
      'open'
    ).and.returnValue({
      afterClosed: () => EMPTY,
    } as unknown as MatDialogRef<unknown>);
    component.reimprimirComprobante();
    return open.calls.mostRecent().args[1]!.data as ComprobanteDialogData;
  }

  it('shows the change below the payments when the cash exceeded the total', () => {
    const { fixture, component } = setup(
      venta({ total: 27, detalles, pagos: [pagoEfectivo] })
    );

    expect(component.vueltoVenta(component.venta()!)).toBe(3);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'pos.checkout.vueltoCortoLabel'
    );
  });

  it('shows no change for an exact payment', () => {
    const { fixture, component } = setup(
      venta({ total: 30, detalles, pagos: [pagoEfectivo] })
    );

    expect(component.vueltoVenta(component.venta()!)).toBe(0);
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain(
      'pos.checkout.vueltoCortoLabel'
    );
  });

  it('builds the same receipt data as the original print for the same sale', () => {
    const data = reimprimir(
      venta({ total: 27, detalles, pagos: [pagoEfectivo] })
    );

    expect(data.total).toBe(27);
    expect(data.vuelto).toBe(3);
    expect(data.pagos).toEqual([
      { metodo: 'pos.checkout.efectivo', monto: 30 },
    ]);
    expect(data.detalles).toEqual([
      {
        productoNombre: 'Paracetamol E2E2',
        numeroLote: 'L-A',
        cantidad: 10,
        precioUnitario: 2.2,
        presentacionDescripcion: 'Caja',
        cantidadEnPresentacion: 1,
      },
      {
        productoNombre: 'Paracetamol E2E2',
        numeroLote: 'L-A',
        cantidad: 2,
        precioUnitario: 2.5,
        presentacionDescripcion: undefined,
        cantidadEnPresentacion: undefined,
      },
    ]);
  });

  it('names the anonymous customer like the original print even though the backend sends "Público General"', () => {
    expect(
      reimprimir(venta({ clienteId: null, clienteNombre: 'Público General' }))
        .clienteNombre
    ).toBe('pos.checkout.clienteEventual');
    TestBed.resetTestingModule();
    expect(
      reimprimir(venta({ clienteId: 'c-1', clienteNombre: 'Juan Perez' }))
        .clienteNombre
    ).toBe('Juan Perez');
  });
});

describe('VentaDetailComponent — reprint button', () => {
  const boton = (element: HTMLElement) =>
    Array.from(element.querySelectorAll('button')).find(b =>
      b.textContent?.includes('pos.actions.reimprimirComprobante')
    );

  it('is hidden only while SUNAT offers the document to print', () => {
    const { component, fixture } = setup(venta());
    const element = fixture.nativeElement as HTMLElement;
    expect(boton(element)).toBeDefined();

    component.documentoSunatImprimible.set(true);
    fixture.detectChanges();

    expect(boton(element)).toBeUndefined();
  });
});
