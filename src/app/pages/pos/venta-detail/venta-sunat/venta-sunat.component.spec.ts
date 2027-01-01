import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { environment } from '@environment/environment';
import { AuthService } from '@core/auth/auth.service';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import {
  EstadoEnvioSunat,
  SunatEstadoComprobante,
  SunatEstadoVenta,
} from '../../models/sunat.model';
import { FileOutputService } from '../../services/file-output.service';
import { VentaSunatComponent } from './venta-sunat.component';
import { aceptarConfirmaciones } from '@shared/testing/confirmacion-testing.providers';

const API = `${environment.api.baseurl}/api/v1`;
const ESTADO_URL = `${API}/ventas/venta-1/sunat`;

function comprobante(
  overrides: Partial<SunatEstadoComprobante> = {}
): SunatEstadoComprobante {
  return {
    comprobanteId: 'c-1',
    tipoComprobante: 2,
    serie: 'B001',
    numero: 1,
    numeroCompleto: 'B001-00000001',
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
    ...overrides,
  };
}

function setup(
  estado: Partial<SunatEstadoVenta> = {},
  permisos: string[] = ['Ventas:Actualizar']
) {
  const files = jasmine.createSpyObj<FileOutputService>('FileOutputService', [
    'download',
    'print',
  ]);
  const notifier = jasmine.createSpyObj<ErrorNotifierService>(
    'ErrorNotifierService',
    ['showError', 'showSuccess']
  );
  aceptarConfirmaciones();
  TestBed.configureTestingModule({
    imports: [VentaSunatComponent],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideNoopAnimations(),
      provideTranslocoTesting(),
      { provide: FileOutputService, useValue: files },
      { provide: ErrorNotifierService, useValue: notifier },
      {
        provide: AuthService,
        useValue: {
          hasPermission: (modulo: string, accion: string) =>
            permisos.includes(`${modulo}:${accion}`),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(VentaSunatComponent);
  fixture.componentRef.setInput('ventaId', 'venta-1');
  const http = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  http.expectOne(ESTADO_URL).flush({
    ventaId: 'venta-1',
    facturacionHabilitada: true,
    formatoImpresion: 'ticket58',
    comprobantes: [comprobante()],
    ...estado,
  });
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  const query = (id: string) =>
    element.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);
  return { fixture, http, files, notifier, query };
}

describe('VentaSunatComponent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('stays hidden for a company without electronic billing', () => {
    const { query } = setup({
      facturacionHabilitada: false,
      comprobantes: [comprobante({ estadoEnvio: null })],
    });

    expect(query('sunat-section')).toBeNull();
  });

  it('downloads the PDF in the print format of the branch', () => {
    const { http, files, query } = setup();

    query('sunat-pdf')!.click();
    http
      .expectOne(`${API}/sunat/comprobantes/c-1/pdf?format=ticket58`)
      .flush(new Blob(['pdf']));

    expect(files.download).toHaveBeenCalledOnceWith(
      jasmine.any(Blob),
      'B001-00000001-ticket58.pdf'
    );
  });

  it('hides the files until the document exists and offers the retry', () => {
    const fallido = comprobante({
      estadoEnvio: EstadoEnvioSunat.Fallido,
      ultimoCodigo: 'Sunat.Api.Timeout',
      documentoDisponible: false,
      puedeReintentar: true,
    });
    const { http, query } = setup({ comprobantes: [fallido] });

    expect(query('sunat-pdf')).toBeNull();
    expect(query('sunat-problema')!.textContent).toContain(
      'sunatErrors.apiTimeout'
    );

    query('sunat-reintentar')!.click();
    http.expectOne(`${API}/sunat/comprobantes/c-1/reintentar`).flush(null);
    http.expectOne(ESTADO_URL).flush({
      ventaId: 'venta-1',
      facturacionHabilitada: true,
      formatoImpresion: 'ticket58',
      comprobantes: [fallido],
    });
  });

  it('does not offer the retry without Ventas:Actualizar', () => {
    const { query } = setup(
      { comprobantes: [comprobante({ puedeReintentar: true })] },
      []
    );

    expect(query('sunat-reintentar')).toBeNull();
  });
});

describe('VentaSunatComponent corrections', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  const recarga = {
    ventaId: 'venta-1',
    facturacionHabilitada: true,
    formatoImpresion: 'ticket58',
    comprobantes: [],
  };
  // setup() already spies the dialogs to answer yes
  const cerrarCon = (valor: unknown) =>
    (MatDialog.prototype.open as jasmine.Spy).and.returnValue({
      afterClosed: () => of(valor),
    } as MatDialogRef<unknown>);

  it('issues a rejected boleta again with the corrected customer', () => {
    const { fixture, http, query } = setup({
      comprobantes: [
        comprobante({
          estadoEnvio: EstadoEnvioSunat.Rechazado,
          puedeReemitir: true,
        }),
      ],
    });
    const cliente = {
      tipoDocumento: '1',
      numero: '12345678',
      nombre: 'Persona Ficticia',
      direccion: null,
    };
    cerrarCon(cliente);
    let emitido = false;
    fixture.componentInstance.comprobanteEmitido.subscribe(
      () => (emitido = true)
    );

    query('sunat-reemitir')!.click();
    const peticion = http.expectOne(`${API}/sunat/comprobantes/c-1/reemitir`);
    expect(peticion.request.body).toEqual({ cliente });
    peticion.flush({ comprobanteId: 'c-2', numeroCompleto: 'B001-00000002' });
    http.expectOne(ESTADO_URL).flush(recarga);

    expect(emitido).toBeTrue();
  });

  it('issues the credit note of a late void after the confirmation', () => {
    const { http, query } = setup({
      comprobantes: [
        comprobante({
          estadoEnvio: EstadoEnvioSunat.Fallido,
          ultimoCodigo: 'Void.Document.DeadlineExceeded',
          puedeEmitirNotaAnulacion: true,
        }),
      ],
    });
    expect(query('sunat-problema')!.textContent).toContain(
      'sunatErrors.bajaFueraDePlazo'
    );
    query('sunat-nota-anulacion')!.click();
    http
      .expectOne(`${API}/sunat/comprobantes/c-1/nota-anulacion`)
      .flush({ comprobanteId: 'n-1', numeroCompleto: 'BC01-00000001' });
    http.expectOne(ESTADO_URL).flush(recarga);
  });

  it('offers no correction without Ventas:Actualizar', () => {
    const { query } = setup(
      {
        comprobantes: [
          comprobante({ puedeReemitir: true, puedeEmitirNotaAnulacion: true }),
        ],
      },
      []
    );

    expect(query('sunat-reemitir')).toBeNull();
    expect(query('sunat-nota-anulacion')).toBeNull();
  });
});

describe('VentaSunatComponent printable document', () => {
  function emitido(estado: Partial<SunatEstadoVenta>): boolean | undefined {
    const { fixture, http } = setup(estado);
    let ultimo: boolean | undefined;
    fixture.componentInstance.documentoImprimible.subscribe(v => (ultimo = v));
    fixture.componentInstance.cargar();
    http.expectOne(ESTADO_URL).flush({
      ventaId: 'venta-1',
      facturacionHabilitada: true,
      formatoImpresion: 'ticket58',
      comprobantes: [comprobante()],
      ...estado,
    });
    return ultimo;
  }

  it('announces the document of an accepted boleta', () => {
    expect(emitido({})).toBeTrue();
  });

  it('does not count a rejected or missing document, nor a credit note', () => {
    for (const cambios of [
      { estadoEnvio: EstadoEnvioSunat.Rechazado },
      { documentoDisponible: false },
      { tipoComprobante: 3 },
    ]) {
      expect(emitido({ comprobantes: [comprobante(cambios)] })).toBeFalse();
      TestBed.resetTestingModule();
    }
  });
});
