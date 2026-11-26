import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { environment } from '@environment/environment';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { provideSofiaDates } from '@shared/date/provide-sofia-dates';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { PrimerProductoDialogComponent } from './primer-producto-dialog.component';
import { SerieBoletaDialogComponent } from './serie-boleta-dialog.component';

const API = `${environment.api.baseurl}/api/v1`;

function providers() {
  const dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);
  const notifier = jasmine.createSpyObj<ErrorNotifierService>('ErrorNotifierService', ['showError', 'showSuccess']);
  return {
    dialogRef,
    notifier,
    list: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideNoopAnimations(),
      provideTranslocoTesting(),
      provideSofiaDates(),
      { provide: MatDialogRef, useValue: dialogRef },
      { provide: MAT_DIALOG_DATA, useValue: { sucursalId: 'suc-1' } },
      { provide: ErrorNotifierService, useValue: notifier },
    ],
  };
}

describe('SerieBoletaDialogComponent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  function setup() {
    const { dialogRef, notifier, list } = providers();
    TestBed.configureTestingModule({ imports: [SerieBoletaDialogComponent], providers: list });
    const component = TestBed.createComponent(SerieBoletaDialogComponent).componentInstance;
    return { component, dialogRef, notifier, httpMock: TestBed.inject(HttpTestingController) };
  }

  it('creates the active boleta series of the branch with the suggested numbering', () => {
    const { component, dialogRef, httpMock } = setup();

    component.guardar();

    const peticion = httpMock.expectOne(`${API}/seriesfiscales`);
    expect(peticion.request.body).toEqual({ prefijoSerie: 'B001', correlativoActual: 0, sucursalId: 'suc-1', tipoComprobante: 2, estadoSerie: 'Activa' });
    peticion.flush('serie-1');
    expect(dialogRef.close).toHaveBeenCalledWith(true);
  });

  it('does not send a series that does not start with B', () => {
    const { component, httpMock } = setup();
    component.form.patchValue({ prefijoSerie: 'F001' });

    component.guardar();

    httpMock.expectNone(`${API}/seriesfiscales`);
  });

  it('explains why the series was rejected and stays open', () => {
    const { component, dialogRef, notifier, httpMock } = setup();

    component.guardar();
    httpMock.expectOne(`${API}/seriesfiscales`).flush({ code: 'SerieFiscal.ActivaDuplicada' }, { status: 409, statusText: 'Conflict' });

    expect(notifier.showError).toHaveBeenCalledWith('primerosPasos.serie.errors.activaDuplicada');
    expect(dialogRef.close).not.toHaveBeenCalled();
  });
});

describe('PrimerProductoDialogComponent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  const lista = (items: { id: string; codigo: string; descripcion: string }[]) => ({ items, pageNumber: 1, totalPages: 1, totalCount: items.length });
  const UNIDADES = [{ id: 'u-caja', codigo: 'CJA', descripcion: 'Caja' }, { id: 'u-und', codigo: 'UND', descripcion: 'Unidad' }];

  function setup(unidades = UNIDADES) {
    const { dialogRef, notifier, list } = providers();
    TestBed.configureTestingModule({ imports: [PrimerProductoDialogComponent], providers: list });
    const fixture = TestBed.createComponent(PrimerProductoDialogComponent);
    const httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    httpMock.expectOne(`${API}/medicamentos/condiciones-venta`).flush(['Venta Libre (OTC)', 'Receta Simple']);
    httpMock.expectOne(r => r.url === `${API}/unidadesmedida`).flush(lista(unidades));
    return { component: fixture.componentInstance, dialogRef, notifier, httpMock };
  }

  function completar(component: PrimerProductoDialogComponent): void {
    component.form.patchValue({
      nombreComercial: ' Paracetamol 500 mg ',
      codigoNacional: ' 775001 ',
      laboratorioNombre: 'Laboratorio Andino',
      precioVentaBase: 1.5,
      numeroLote: 'L-001',
      fechaCaducidad: new Date(2099, 0, 31),
      cantidad: 100,
    });
  }

  it('preselects the single unit and registers the product with trimmed values', () => {
    const { component, dialogRef, httpMock } = setup();
    completar(component);

    component.guardar();

    const peticion = httpMock.expectOne(`${API}/onboarding/primer-producto`);
    expect(peticion.request.body).toEqual(jasmine.objectContaining({
      nombreComercial: 'Paracetamol 500 mg',
      codigoNacional: '775001',
      unidadBaseId: 'u-und',
      condicionVenta: 0,
      cantidad: 100,
    }));
    expect(peticion.request.body.fechaCaducidad).toMatch(/^2099-01-31T00:00:00[+-]\d{2}:\d{2}$/);
    peticion.flush('prod-1');
    expect(dialogRef.close).toHaveBeenCalledWith(true);
  });

  it('creates the basic units when the company has none', () => {
    const { component, httpMock } = setup([]);

    httpMock.expectOne(`${API}/onboarding/unidades-basicas`).flush(4);
    httpMock.expectOne(r => r.url === `${API}/unidadesmedida`).flush(lista(UNIDADES));

    expect(component.unidades().length).toBe(2);
    expect(component.form.value.unidadBaseId).toBe('u-und');
  });

  it('does not send an incomplete form', () => {
    const { component, httpMock } = setup();

    component.guardar();

    httpMock.expectNone(`${API}/onboarding/primer-producto`);
  });

  it('explains a duplicated code', () => {
    const { component, notifier, httpMock } = setup();
    completar(component);

    component.guardar();
    httpMock.expectOne(`${API}/onboarding/primer-producto`).flush({ code: 'Medicamento.CodigoNacional.Duplicado' }, { status: 409, statusText: 'Conflict' });

    expect(notifier.showError).toHaveBeenCalledWith('primerosPasos.producto.errors.codigoDuplicado');
  });
});
