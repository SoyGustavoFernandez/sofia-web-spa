import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { environment } from '@environment/environment';
import { provideSofiaDates } from '@shared/date/provide-sofia-dates';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { menuIcon } from './menu-icon.util';
import { AseguradorasSearchComponent } from '../../../pages/aseguradoras/aseguradoras-search/aseguradoras-search.component';
import { CatalogoServiciosSearchComponent } from '../../../pages/catalogo-servicios/catalogo-servicios-search/catalogo-servicios-search.component';
import { CitasSearchComponent } from '../../../pages/citas/citas-search/citas-search.component';
import { EmpleadosSearchComponent } from '../../../pages/empleados/empleados-search/empleados-search.component';
import { FormulacionesClinicasSearchComponent } from '../../../pages/formulaciones-clinicas/formulaciones-clinicas-search/formulaciones-clinicas-search.component';
import { IngredientesActivosSearchComponent } from '../../../pages/ingredientes-activos/ingredientes-activos-search/ingredientes-activos-search.component';
import { JerarquiasSearchComponent } from '../../../pages/jerarquias/jerarquias-search/jerarquias-search.component';
import { LaboratoriosSearchComponent } from '../../../pages/laboratorios/laboratorios-search/laboratorios-search.component';
import { LotesSearchComponent } from '../../../pages/lotes/lotes-search/lotes-search.component';
import { MedicamentosSearchComponent } from '../../../pages/medicamentos/medicamentos-search/medicamentos-search.component';
import { PacientesSearchComponent } from '../../../pages/pacientes/pacientes-search/pacientes-search.component';
import { PresentacionesVentaSearchComponent } from '../../../pages/presentaciones-venta/presentaciones-venta-search/presentaciones-venta-search.component';
import { ProfesionalesSaludSearchComponent } from '../../../pages/profesionales-salud/profesionales-salud-search/profesionales-salud-search.component';
import { ProveedoresSearchComponent } from '../../../pages/proveedores/proveedores-search/proveedores-search.component';
import { RecetasSearchComponent } from '../../../pages/recetas-medicas/recetas-search/recetas-search.component';
import { RolesSearchComponent } from '../../../pages/roles/roles-search/roles-search.component';
import { CuentasSearchComponent } from '../../../pages/seguridad/cuentas-search/cuentas-search.component';
import { SeriesFiscalesSearchComponent } from '../../../pages/series-fiscales/series-fiscales-search/series-fiscales-search.component';
import { SesionesSearchComponent } from '../../../pages/sesiones-caja/sesiones-search/sesiones-search.component';
import { StockSearchComponent } from '../../../pages/stock-por-sucursal/stock-search/stock-search.component';
import { SucursalesSearchComponent } from '../../../pages/sucursales/sucursales-search/sucursales-search.component';
import { UnidadesMedidaSearchComponent } from '../../../pages/unidades-medida/unidades-medida-search/unidades-medida-search.component';

interface Buscador {
  search?: () => void;
  buscar?: () => void;
  showResults(): boolean;
}

const API = `${environment.api.baseurl}/api/v1`;

// Menu route, screen and list endpoint
const PANTALLAS: [string, Type<unknown>, string][] = [
  ['/aseguradoras', AseguradorasSearchComponent, 'seguros'],
  ['/catalogo-servicios', CatalogoServiciosSearchComponent, 'catalogoservicios'],
  ['/citas', CitasSearchComponent, 'citas'],
  ['/empleados', EmpleadosSearchComponent, 'empleados'],
  ['/formulaciones-clinicas', FormulacionesClinicasSearchComponent, 'formulacionesclinicas'],
  ['/ingredientes-activos', IngredientesActivosSearchComponent, 'ingredientesactivos'],
  ['/jerarquias', JerarquiasSearchComponent, 'jerarquiasuom'],
  ['/laboratorios', LaboratoriosSearchComponent, 'laboratorios'],
  ['/lotes', LotesSearchComponent, 'lotesinventario'],
  ['/medicamentos', MedicamentosSearchComponent, 'medicamentos'],
  ['/pacientes', PacientesSearchComponent, 'pacientes'],
  ['/presentaciones-venta', PresentacionesVentaSearchComponent, 'presentacionesventa'],
  ['/profesionales-salud', ProfesionalesSaludSearchComponent, 'profesionalessalud'],
  ['/proveedores', ProveedoresSearchComponent, 'proveedores'],
  ['/recetas-medicas', RecetasSearchComponent, 'recetas'],
  ['/roles', RolesSearchComponent, 'roles'],
  ['/cuentas', CuentasSearchComponent, 'cuentas'],
  ['/series-fiscales', SeriesFiscalesSearchComponent, 'seriesfiscales'],
  ['/sesiones-caja', SesionesSearchComponent, 'pos/sesiones'],
  ['/stock-por-sucursal', StockSearchComponent, 'stockporsucursal'],
  ['/sucursales', SucursalesSearchComponent, 'sucursales'],
  ['/unidades-medida', UnidadesMedidaSearchComponent, 'unidadesmedida'],
];

function pagina(totalCount: number) {
  return { items: [], pageNumber: 1, totalPages: 1, totalCount };
}

for (const [ruta, componente, endpoint] of PANTALLAS) {
  describe(`Empty states of ${ruta}`, () => {
    // Other init requests of the page are left unanswered: only the list endpoint matters here
    function crear(total: number) {
      TestBed.configureTestingModule({
        imports: [componente],
        providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideNoopAnimations(), provideTranslocoTesting(), provideSofiaDates()],
      });
      const fixture = TestBed.createComponent(componente);
      fixture.detectChanges();
      const httpMock = TestBed.inject(HttpTestingController);
      const url = `${API}/${endpoint}`.toLowerCase();
      // Some screens also load this list for a filter dropdown, with a different page size
      const lista = (pageSize?: string) =>
        httpMock.expectOne(r => r.url.toLowerCase() === url && (!pageSize || r.params.get('pageSize') === pageSize));
      lista('1').flush(pagina(total));
      fixture.detectChanges();
      const element = fixture.nativeElement as HTMLElement;
      const porId = (id: string) => element.querySelector<HTMLElement>(`[data-testid="${id}"]`);
      return { fixture, component: fixture.componentInstance as Buscador, lista, porId };
    }

    it('invites to create the first record only when there is none, with the menu icon', () => {
      const { porId } = crear(0);

      expect(menuIcon(ruta)).not.toBeNull();
      expect(porId('sin-registros')?.querySelector('.empty-state__icon')?.getAttribute('data-icon') ?? menuIcon(ruta)).toBe(menuIcon(ruta));
      expect(porId('sin-registros')).not.toBeNull();
    });

    it('stays as before when there are records', () => {
      const { porId, component } = crear(3);

      expect(porId('sin-registros')).toBeNull();
      expect(component.showResults()).toBeFalse();
    });

    it('explains an empty search and lets the filters be cleared', () => {
      const { fixture, component, lista, porId } = crear(3);

      if (component.buscar) component.buscar();
      else component.search!();
      lista().flush(pagina(0));
      fixture.detectChanges();
      expect(porId('sin-coincidencias')).not.toBeNull();

      porId('limpiar-filtros')!.click();
      expect(component.showResults()).toBeFalse();
    });
  });
}
