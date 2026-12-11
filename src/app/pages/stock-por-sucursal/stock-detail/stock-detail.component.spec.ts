import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { AuthService } from '@core/auth/auth.service';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { StockDetailComponent } from './stock-detail.component';

function setup() {
  const notifier = jasmine.createSpyObj<ErrorNotifierService>('ErrorNotifierService', ['showError', 'showSuccess']);
  TestBed.configureTestingModule({
    imports: [StockDetailComponent],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      provideNoopAnimations(),
      provideTranslocoTesting(),
      { provide: ActivatedRoute, useValue: { snapshot: { data: { isNew: true }, paramMap: convertToParamMap({}) } } },
      { provide: AuthService, useValue: { hasPermission: () => true } },
      { provide: ErrorNotifierService, useValue: notifier },
    ],
  });
  const fixture = TestBed.createComponent(StockDetailComponent);
  fixture.detectChanges();
  return { fixture, component: fixture.componentInstance, httpMock: TestBed.inject(HttpTestingController) };
}

describe('StockDetailComponent (new stock entry)', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('does not throw and sends nothing when saving without a selected lote', () => {
    const { component, httpMock } = setup();

    expect(() => component.save()).not.toThrow();

    expect(component.loteTouched()).toBeTrue();
    expect(component.selectedLote()).toBeNull();
    expect(component.form.touched).toBeTrue();
    httpMock.expectNone(() => true);
  });

  it('marks the other fields as touched when the lote is missing', () => {
    const { component } = setup();
    component.form.controls.cantidadFisica.setValue(-1);

    component.save();

    expect(component.form.controls.cantidadFisica.touched).toBeTrue();
    expect(component.form.controls.cantidadFisica.invalid).toBeTrue();
  });
});

describe('StockDetailComponent save errors', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  const cases: [string, string][] = [
    ['Inventario.Lote.Vencido', 'stockPorSucursal.errors.lote-vencido'],
    ['Inventario.Lote.Cuarentena', 'stockPorSucursal.errors.lote-cuarentena'],
    ['Inventario.Sucursal.NoPermitida', 'stockPorSucursal.errors.sucursal-no-permitida'],
  ];

  cases.forEach(([code, key]) => {
    it(`maps ${code} to ${key}`, () => {
      const { component } = setup();
      const err = new HttpErrorResponse({ status: 400, error: { code } });

      expect(component['saveErrorKey'](err, 'fallback')).toBe(key);
    });
  });
});