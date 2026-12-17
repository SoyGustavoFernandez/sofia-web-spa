import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { environment } from '@environment/environment';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { activatedRouteStub } from '@shared/testing/activated-route-stub';
import { AuditoriaDetailComponent } from './auditoria-detail.component';

const BASE = `${environment.api.baseurl}/api/v1/auditoria`;

describe('AuditoriaDetailComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuditoriaDetailComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNoopAnimations(),
        provideTranslocoTesting(),
        {
          provide: ActivatedRoute,
          useValue: activatedRouteStub({ id: 'ev-1' }),
        },
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('loads the event and shows the payloads as formatted JSON', () => {
    const fixture = TestBed.createComponent(AuditoriaDetailComponent);
    fixture.detectChanges();
    httpMock.expectOne(`${BASE}/ev-1`).flush({
      id: 'ev-1',
      fechaHoraEvento: '2026-12-10T15:00:00Z',
      empleadoId: 'e1',
      empleadoNombre: 'Ana Paz',
      tipoAccion: 'EMPRESA_ACTUALIZAR',
      tablaAfectada: 'Empresas',
      registroIdAfectado: 'r1',
      direccionIp: '10.0.0.1',
      payloadAnterior: '{"a":1}',
      payloadNuevo: null,
    });
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('"a": 1');
    expect(
      fixture.nativeElement.querySelector('[data-testid="payload-nuevo"]')
    ).toBeNull();
  });

  it('pretty() returns text that is not JSON as it was saved', () => {
    const component = TestBed.createComponent(
      AuditoriaDetailComponent
    ).componentInstance;

    expect(component.pretty('texto libre')).toBe('texto libre');
    expect(component.pretty(null)).toBe('');
  });
});
