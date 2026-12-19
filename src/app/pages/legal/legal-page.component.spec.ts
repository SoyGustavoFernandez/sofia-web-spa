import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { environment } from '@environment/environment';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { LegalPageComponent, SECCIONES } from './legal-page.component';

const URL = `${environment.api.baseurl}/api/v1/legal/titular`;

function setup(documento: 'terminos' | 'privacidad') {
  TestBed.configureTestingModule({
    imports: [LegalPageComponent],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      provideTranslocoTesting(),
      { provide: ActivatedRoute, useValue: { snapshot: { data: { documento } } } },
      { provide: ErrorNotifierService, useValue: jasmine.createSpyObj('ErrorNotifierService', ['showError']) },
    ],
  });
  const fixture = TestBed.createComponent(LegalPageComponent);
  fixture.detectChanges();
  return { fixture, component: fixture.componentInstance, httpMock: TestBed.inject(HttpTestingController) };
}

describe('LegalPageComponent', () => {
  for (const documento of ['terminos', 'privacidad'] as const) {
    it(`renders every section of ${documento}`, () => {
      const { fixture } = setup(documento);

      expect((fixture.nativeElement as HTMLElement).querySelectorAll('section').length).toBe(SECCIONES[documento].length);
    });
  }

  it('shows a placeholder for every owner value that is not published', () => {
    const { component, httpMock } = setup('terminos');

    httpMock.expectOne(URL).flush({ razonSocial: 'Titular SAC', ruc: null, domicilio: null, correo: null, telefono: null });

    expect(component.ruc()).toBe('');
    expect(component.parametros('?', '')).toEqual({ razonSocial: 'Titular SAC', conRuc: '', domicilio: '?', correo: '?', telefono: '?' });
    expect(component.sinTitular()).toBeFalse();
  });
});
