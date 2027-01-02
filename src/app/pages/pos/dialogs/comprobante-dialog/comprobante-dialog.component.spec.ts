import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import {
  EstadoEnvioSunat,
  SunatEstadoComprobante,
  SunatEstadoVenta,
} from '../../models/sunat.model';
import { FileOutputService } from '../../services/file-output.service';
import { SunatService } from '../../services/sunat.service';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { providePermissions } from '@shared/testing/permissions-testing.providers';
import { ComprobanteDto } from '../../models/venta.model';
import { ReceiptPrintService } from '../../services/receipt-print.service';
import {
  ComprobanteDialogComponent,
  ComprobanteDialogData,
  SUNAT_CONSULTA_MS,
  SUNAT_MAX_CONSULTAS,
} from './comprobante-dialog.component';

const comprobante: ComprobanteDto = {
  tipo: 'Boleta',
  numero: 'B001-00000012',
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
};

function setup(
  overrides: Partial<ComprobanteDto> = {},
  permisos: string[] = ['Ventas:Crear'],
  dataOverrides: Partial<ComprobanteDialogData> = {}
) {
  const data: ComprobanteDialogData = {
    comprobante: { ...comprobante, ...overrides },
    total: 50,
    subtotal: 42.37,
    igv: 7.63,
    metodosPago: 'Efectivo',
    detalles: [],
    pagos: [],
    vuelto: 0,
    clienteNombre: 'Juan Perez',
    cajeroNombre: 'Cajero QA',
    fecha: new Date(2026, 8, 30),
    ...dataOverrides,
  };
  const receiptPrint = jasmine.createSpyObj<ReceiptPrintService>(
    'ReceiptPrintService',
    ['print']
  );
  TestBed.configureTestingModule({
    imports: [ComprobanteDialogComponent],
    providers: [
      provideNoopAnimations(),
      provideTranslocoTesting(),
      providePermissions(permisos),
      { provide: MatDialogRef, useValue: { close: () => undefined } },
      { provide: MAT_DIALOG_DATA, useValue: data },
      { provide: ReceiptPrintService, useValue: receiptPrint },
      // These cases never send a sale id, so the status is not requested
      { provide: SunatService, useValue: {} },
      { provide: FileOutputService, useValue: {} },
      { provide: ErrorNotifierService, useValue: {} },
    ],
  });
  const fixture = TestBed.createComponent(ComprobanteDialogComponent);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const printed = root.querySelector('.pos-print-receipt') as HTMLElement;
  return {
    fixture,
    component: fixture.componentInstance,
    receiptPrint,
    text: root.textContent ?? '',
    printed,
  };
}

describe('ComprobanteDialogComponent', () => {
  it('prints the issuer legal data and the customer document on the receipt', () => {
    const { component, text } = setup();
    expect(text).toContain('Botica QA');
    expect(text).toContain('20212971893');
    expect(text).toContain('Av. Arequipa 123');
    expect(text).not.toContain('Kompila');
    expect(component.clienteDocumento()).toBe('tipos-documento.1 45781236');
  });

  it('shows the status through its i18n key instead of the raw value', () => {
    const { component } = setup();
    expect(component.estadoLabel('NoEnviado')).toBe(
      'pos.estadoComprobante.NoEnviado'
    );
    expect(component.estadoLabel('Desconocido')).toBe('Desconocido');
  });

  it('prints no document for the anonymous customer', () => {
    const { component } = setup({
      clienteTipoDocumento: '-',
      clienteNumeroDocumento: '00000000',
      clienteNombre: 'CLIENTE EVENTUAL',
    });
    expect(component.clienteDocumento()).toBeNull();
  });

  it('offers starting a new sale only to a user who can create sales', () => {
    expect(setup().text).toContain('pos.actions.nuevaVenta');
    TestBed.resetTestingModule();

    const { text } = setup({}, ['Ventas:Leer']);

    expect(text).not.toContain('pos.actions.nuevaVenta');
    expect(text).toContain('pos.actions.imprimirComprobante');
  });

  it('sends only the receipt element to the isolated printer', () => {
    const { component, receiptPrint } = setup();
    component.imprimir();
    expect(receiptPrint.print).toHaveBeenCalledTimes(1);
    const printed = receiptPrint.print.calls.mostRecent().args[0];
    expect(printed.classList).toContain('pos-print-receipt');
    expect(printed.textContent).toContain('B001-00000012');
    expect(printed.querySelector('button')).toBeNull();
  });

  describe('printed change', () => {
    const pagos = [{ metodo: 'Efectivo', monto: 10 }];

    it('prints the change after the payments when there is any', () => {
      const { printed } = setup({}, ['Ventas:Crear'], {
        total: 7.5,
        pagos,
        vuelto: 2.5,
      });
      const rows = Array.from(printed.querySelectorAll('.pos-print-row')).map(
        r => r.textContent?.replace(/\s+/g, ' ').trim()
      );

      const pago = rows.findIndex(r => r?.startsWith('Efectivo'));
      expect(rows[pago + 1]).toBe('pos.checkout.vueltoCortoLabelS/ 2.50');
    });

    it('prints no change row when the payment was exact', () => {
      const { printed } = setup({}, ['Ventas:Crear'], {
        total: 7.5,
        pagos: [{ metodo: 'Efectivo', monto: 7.5 }],
        vuelto: 0,
      });
      expect(printed.textContent).not.toContain(
        'pos.checkout.vueltoCortoLabel'
      );
    });
  });

  describe('printed lines', () => {
    const detalles = [
      {
        productoNombre: 'Paracetamol',
        numeroLote: 'L-A',
        cantidad: 10,
        precioUnitario: 2.2,
        presentacionDescripcion: 'Caja',
        cantidadEnPresentacion: 1,
      },
      {
        productoNombre: 'Paracetamol',
        numeroLote: 'L-A',
        cantidad: 2,
        precioUnitario: 2.5,
      },
    ];

    function filas(printed: HTMLElement): string[][] {
      return Array.from(printed.querySelectorAll('tbody tr')).map(tr =>
        Array.from(tr.querySelectorAll('td')).map(
          td => td.textContent?.replace(/\s+/g, ' ').trim() ?? ''
        )
      );
    }

    it('prints a line sold by presentation with its presentation quantity, price and the same total', () => {
      const { printed } = setup({}, ['Ventas:Crear'], { detalles });
      expect(filas(printed)[0]).toEqual([
        'Paracetamol (L-A)',
        '1 × Caja (10)',
        '22.00',
        '22.00',
      ]);
    });

    it('prints a loose line of the same lot in units', () => {
      const { printed } = setup({}, ['Ventas:Crear'], { detalles });
      expect(filas(printed)[1]).toEqual([
        'Paracetamol (L-A)',
        '2',
        '2.50',
        '5.00',
      ]);
    });

    it('renders two rows for two lines of the same lot', () => {
      const { printed } = setup({}, ['Ventas:Crear'], { detalles });
      expect(printed.querySelectorAll('tbody tr').length).toBe(2);
    });

    it('prints a line with a presentation description but no presentation quantity in units', () => {
      const { printed } = setup({}, ['Ventas:Crear'], {
        detalles: [
          {
            ...detalles[1],
            presentacionDescripcion: 'Caja',
            cantidadEnPresentacion: null,
          },
        ],
      });
      expect(filas(printed)[0]).toEqual([
        'Paracetamol (L-A)',
        '2',
        '2.50',
        '5.00',
      ]);
    });
  });
});

describe('ComprobanteDialogComponent electronic receipt', () => {
  const enviado = (
    cambios: Partial<SunatEstadoComprobante> = {}
  ): SunatEstadoComprobante => ({
    comprobanteId: 'c-1',
    tipoComprobante: 2,
    serie: 'B001',
    numero: 12,
    numeroCompleto: 'B001-12',
    estadoComprobante: 'Aceptado',
    estadoEnvio: EstadoEnvioSunat.Aceptado,
    esBaja: false,
    ultimoCodigo: null,
    sunatCodigo: null,
    sunatMensaje: null,
    advertencias: [],
    intentos: 1,
    proximoIntentoUtc: null,
    enviadoUtc: null,
    aceptadoUtc: null,
    puedeReintentar: false,
    documentoDisponible: true,
    puedeReemitir: false,
    puedeEmitirNotaAnulacion: false,
    reemplazado: false,
    clienteTipoDocumento: '-',
    clienteNumero: '00000000',
    clienteNombre: 'CLIENTE EVENTUAL',
    clienteDireccion: null,
    ...cambios,
  });
  const enCola = enviado({ estadoEnvio: null, documentoDisponible: false });
  const venta = (
    c: SunatEstadoComprobante,
    facturacionHabilitada = true
  ): SunatEstadoVenta => ({
    ventaId: 'v-1',
    facturacionHabilitada,
    formatoImpresion: 'ticket58',
    comprobantes: [c],
  });

  function abrir(...respuestas: (SunatEstadoVenta | Error)[]) {
    const sunat = jasmine.createSpyObj<SunatService>('SunatService', [
      'estadoVenta',
      'pdf',
    ]);
    let consulta = 0;
    sunat.estadoVenta.and.callFake(() => {
      const r = respuestas[Math.min(consulta++, respuestas.length - 1)];
      return r instanceof Error ? throwError(() => r) : of(r);
    });
    sunat.pdf.and.returnValue(of(new Blob()));
    const files = jasmine.createSpyObj<FileOutputService>('FileOutputService', [
      'print',
    ]);
    const ticket = jasmine.createSpyObj<ReceiptPrintService>(
      'ReceiptPrintService',
      ['print']
    );
    const notifier = jasmine.createSpyObj<ErrorNotifierService>(
      'ErrorNotifierService',
      ['showError']
    );
    TestBed.configureTestingModule({
      imports: [ComprobanteDialogComponent],
      providers: [
        provideNoopAnimations(),
        provideTranslocoTesting(),
        providePermissions(['Ventas:Crear']),
        { provide: MatDialogRef, useValue: { close: () => undefined } },
        {
          provide: MAT_DIALOG_DATA,
          useValue: {
            ventaId: 'v-1',
            comprobante,
            total: 1,
            subtotal: 1,
            igv: 0,
            metodosPago: '',
            detalles: [],
            pagos: [],
            vuelto: 0,
            clienteNombre: '',
            cajeroNombre: null,
            fecha: new Date(),
          },
        },
        { provide: SunatService, useValue: sunat },
        { provide: FileOutputService, useValue: files },
        { provide: ReceiptPrintService, useValue: ticket },
        { provide: ErrorNotifierService, useValue: notifier },
      ],
    });
    const fixture = TestBed.createComponent(ComprobanteDialogComponent);
    fixture.detectChanges();
    return {
      fixture,
      component: fixture.componentInstance,
      sunat,
      files,
      ticket,
      notifier,
    };
  }

  const boton = (root: HTMLElement) =>
    root.querySelector('[data-testid="imprimir"]') as HTMLButtonElement;

  it('waits for the electronic document and prints it in the branch format', fakeAsync(() => {
    const { fixture, component, sunat, files, ticket } = abrir(
      venta(enCola),
      venta(enviado())
    );
    tick(0);
    fixture.detectChanges();
    expect(component.fase()).toBe('esperando');
    expect(boton(fixture.nativeElement).disabled).toBeTrue();

    tick(SUNAT_CONSULTA_MS);
    fixture.detectChanges();
    component.imprimir();

    expect(component.fase()).toBe('electronico');
    expect(sunat.pdf).toHaveBeenCalledOnceWith('c-1', 'ticket58');
    expect(files.print).toHaveBeenCalledTimes(1);
    expect(ticket.print).not.toHaveBeenCalled();
    tick(SUNAT_CONSULTA_MS * SUNAT_MAX_CONSULTAS);
    expect(sunat.estadoVenta).toHaveBeenCalledTimes(2);
  }));

  it('prints the SOFIA ticket when the company has no electronic billing', fakeAsync(() => {
    const { component, sunat, ticket } = abrir(venta(enCola, false));
    tick(0);
    component.imprimir();

    expect(component.fase()).toBe('ticket');
    expect(ticket.print).toHaveBeenCalledTimes(1);
    expect(sunat.pdf).not.toHaveBeenCalled();
    tick(SUNAT_CONSULTA_MS * SUNAT_MAX_CONSULTAS);
    expect(sunat.estadoVenta).toHaveBeenCalledTimes(1);
  }));

  it('falls back to the provisional ticket for a rejected comprobante', fakeAsync(() => {
    const { component, ticket } = abrir(
      venta(enviado({ estadoEnvio: EstadoEnvioSunat.Rechazado }))
    );
    tick(0);
    component.imprimir();

    expect(component.fase()).toBe('noDisponible');
    expect(ticket.print).toHaveBeenCalledTimes(1);
  }));

  it('stops waiting after the last attempt', fakeAsync(() => {
    const { component, sunat } = abrir(venta(enCola));
    tick(SUNAT_CONSULTA_MS * SUNAT_MAX_CONSULTAS);

    expect(component.fase()).toBe('noDisponible');
    expect(sunat.estadoVenta).toHaveBeenCalledTimes(SUNAT_MAX_CONSULTAS);
  }));

  it('keeps the ticket available when the status cannot be read', fakeAsync(() => {
    const { component } = abrir(new Error('sin conexion'));
    tick(0);

    expect(component.fase()).toBe('ticket');
  }));

  it('reports a failed PDF download and offers the provisional ticket', fakeAsync(() => {
    const { component, sunat, notifier } = abrir(venta(enviado()));
    tick(0);
    sunat.pdf.and.returnValue(throwError(() => new Error('500')));
    component.imprimir();

    expect(notifier.showError).toHaveBeenCalledTimes(1);
    expect(component.fase()).toBe('noDisponible');
  }));
});
