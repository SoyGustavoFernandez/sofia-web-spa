import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { environment } from '@environment/environment';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { AuditoriaSearchComponent } from './auditoria-search.component';

const BASE = `${environment.api.baseurl}/api/v1/auditoria`;

describe('AuditoriaSearchComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuditoriaSearchComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNoopAnimations(),
        provideTranslocoTesting(),
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function create() {
    const fixture = TestBed.createComponent(AuditoriaSearchComponent);
    fixture.detectChanges();
    httpMock
      .expectOne(`${BASE}/tipos-accion`)
      .flush(['LOGIN_OK', 'VENTA_ANULAR']);
    return fixture.componentInstance;
  }

  it('loads the action types and starts with hidden results', () => {
    const component = create();

    expect(component.tiposAccion()).toEqual(['LOGIN_OK', 'VENTA_ANULAR']);
    expect(component.showResults()).toBeFalse();
  });

  it('search() sends the action type and shows the results', () => {
    const component = create();
    component.searchForm.patchValue({ tipoAccion: 'VENTA_ANULAR' });

    component.search();
    const req = httpMock.expectOne(r => r.url === BASE);
    expect(req.request.params.get('tipoAccion')).toBe('VENTA_ANULAR');
    req.flush({
      items: [{ id: 'e1' }],
      pageNumber: 1,
      totalPages: 1,
      totalCount: 1,
    });

    expect(component.showResults()).toBeTrue();
    expect(component.totalCount()).toBe(1);
  });

  it('clear() resets the filters and hides the results', () => {
    const component = create();
    component.search();
    httpMock
      .expectOne(r => r.url === BASE)
      .flush({ items: [], pageNumber: 1, totalPages: 0, totalCount: 0 });

    component.clear();

    expect(component.showResults()).toBeFalse();
    expect(component.searchForm.value.tipoAccion).toBeNull();
  });

  it('accionLabel() falls back to the raw code when there is no translation', () => {
    const component = create();

    expect(component.accionLabel('CODIGO_SIN_TRADUCCION')).toBe(
      'CODIGO_SIN_TRADUCCION'
    );
  });
  it('keeps the picked employee id after the autocomplete value settles', fakeAsync(() => {
    const component = create();
    const empleado = { id: 'emp-1', nombre_Completo: 'Ana Paz' };
    component.onEmpleadoSelected({ option: { value: empleado } } as never);
    component.searchForm.controls.empleadoNombre.setValue(empleado as never);
    tick(300);

    component.search();
    const req = httpMock.expectOne(r => r.url === BASE);
    expect(req.request.params.get('empleadoId')).toBe('emp-1');
    req.flush({ items: [], pageNumber: 1, totalPages: 0, totalCount: 0 });
  }));
});
