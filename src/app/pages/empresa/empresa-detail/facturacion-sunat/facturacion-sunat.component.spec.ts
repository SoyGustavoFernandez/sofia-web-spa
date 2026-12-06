import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { environment } from '@environment/environment';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { ConfiguracionSunat } from '../../models/facturacion-sunat.model';
import { FacturacionSunatComponent } from './facturacion-sunat.component';

const URL = `${environment.api.baseurl}/api/v1/empresas/emp-1/facturacion-sunat`;
const DESDE = '2026-12-05T05:00:00Z';

function setup(config: Partial<ConfiguracionSunat> = {}) {
  const notifier = jasmine.createSpyObj<ErrorNotifierService>(
    'ErrorNotifierService',
    ['showSuccess', 'showServerError']
  );
  TestBed.configureTestingModule({
    imports: [FacturacionSunatComponent],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideNoopAnimations(),
      provideNativeDateAdapter(),
      provideTranslocoTesting(),
      { provide: ErrorNotifierService, useValue: notifier },
    ],
  });
  const fixture = TestBed.createComponent(FacturacionSunatComponent);
  fixture.componentRef.setInput('empresaId', 'emp-1');
  const http = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  http.expectOne(URL).flush({
    empresaId: 'emp-1',
    configurada: true,
    habilitado: true,
    desdeUtc: DESDE,
    tieneApiKey: true,
    tieneWebhookSecret: true,
    integracionDisponible: true,
    rutaWebhook: '/api/v1/webhooks/sunat/emp-1',
    ...config,
  });
  fixture.detectChanges();
  return { component: fixture.componentInstance, http, notifier };
}

describe('FacturacionSunatComponent', () => {
  it('keeps the stored secrets and start instant when only pausing', () => {
    const { component, http } = setup();
    component.editar();
    component.form.controls.habilitado.setValue(false);

    component.guardar();

    const req = http.expectOne(URL);
    expect(req.request.method).toBe('PUT');
    expect(JSON.parse(JSON.stringify(req.request.body))).toEqual({
      habilitado: false,
      desdeUtc: DESDE,
    });
  });

  it('requires the API key the first time', () => {
    const { component, http } = setup({
      configurada: false,
      habilitado: false,
      desdeUtc: null,
      tieneApiKey: false,
      tieneWebhookSecret: false,
    });
    component.editar();
    component.form.controls.desde.setValue(new Date(2026, 11, 5));

    component.guardar();
    http.expectNone(URL);

    component.form.controls.apiKey.setValue('clave-de-prueba');
    component.guardar();
    expect(http.expectOne(URL).request.body.apiKey).toBe('clave-de-prueba');
  });
});
