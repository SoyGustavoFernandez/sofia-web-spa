import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { environment } from '@environment/environment';
import { AuthService } from '@core/auth/auth.service';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { LotesSearchComponent } from './lotes-search.component';

const URL = `${environment.api.baseurl}/api/v1/lotesinventario`;
const LOTE = {
  id: 'lote-1',
  productoId: 'prod-1',
  nombreProducto: 'Ibuprofeno',
  numeroLoteMfr: 'L-1',
  fechaFabricacion: null,
  fechaCaducidad: '2027-01-01',
};

function pagina(items: unknown[], totalCount = items.length) {
  return { items, pageNumber: 1, totalPages: 1, totalCount };
}

describe('LotesSearchComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LotesSearchComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'lotes', children: [] }]),
        provideNoopAnimations(),
        provideTranslocoTesting(),
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  // Answers the initial "does the company have any batch" check with the given total
  function crear(total: number) {
    const fixture = TestBed.createComponent(LotesSearchComponent);
    fixture.detectChanges();
    const check = httpMock.expectOne(r => r.url === URL);
    expect(check.request.params.get('pageSize')).toBe('1');
    check.flush(pagina(total ? [LOTE] : [], total));
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const porId = (id: string) => element.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    return { fixture, component: fixture.componentInstance, porId };
  }

  function buscar(fixture: ReturnType<typeof crear>['fixture'], items: unknown[]): void {
    fixture.componentInstance.search();
    httpMock.expectOne(r => r.url === URL).flush(pagina(items));
    fixture.detectChanges();
  }

  it('keeps the results hidden until a search when there are batches', () => {
    const { component, porId } = crear(3);

    expect(component.showResults()).toBeFalse();
    expect(porId('sin-registros')).toBeNull();
    expect(porId('sin-coincidencias')).toBeNull();
  });

  it('invites to create the first batch on entry when there is none', () => {
    const { porId } = crear(0);

    expect(porId('sin-registros')?.textContent).toContain('lotes.empty.title');
  });

  // The permission directive takes its module from the route, so these two run on /lotes
  for (const puedeCrear of [true, false]) {
    it(`shows the creation button only to users who can create (${puedeCrear})`, async () => {
      const permiso = spyOn(TestBed.inject(AuthService), 'hasPermission').and.returnValue(puedeCrear);
      await TestBed.inject(Router).navigateByUrl('/lotes');

      const { porId } = crear(0);

      expect(permiso).toHaveBeenCalledWith(jasmine.any(String), 'Crear');
      expect(porId('sin-registros')).not.toBeNull();
      expect(porId('crear-primero') !== null).toBe(puedeCrear);
    });
  }

  it('search() populates the results table and shows it', () => {
    const { fixture, component, porId } = crear(1);

    buscar(fixture, [LOTE]);

    expect(component.showResults()).toBeTrue();
    expect(component.items().length).toBe(1);
    expect(porId('sin-coincidencias')).toBeNull();
  });

  it('explains that nothing matched and clears the filters from there', () => {
    const { fixture, component, porId } = crear(5);
    component.searchForm.patchValue({ numeroLote: 'NO-EXISTE' }, { emitEvent: false });

    buscar(fixture, []);
    expect(porId('sin-coincidencias')?.textContent).toContain('lotes.empty.noMatchTitle');

    porId('limpiar-filtros')!.click();
    fixture.detectChanges();

    expect(component.showResults()).toBeFalse();
    expect(component.searchForm.value.numeroLote).toBeNull();
  });

  it('clear() resets the form and hides the results again', () => {
    const { fixture, component } = crear(1);
    buscar(fixture, [LOTE]);

    component.clear();

    expect(component.showResults()).toBeFalse();
    expect(component.items()).toEqual([]);
    expect(component.searchForm.value.productoNombre).toBeNull();
  });
});
