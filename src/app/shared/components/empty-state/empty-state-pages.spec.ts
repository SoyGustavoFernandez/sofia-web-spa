import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { environment } from '@environment/environment';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { LaboratoriosSearchComponent } from '../../../pages/laboratorios/laboratorios-search/laboratorios-search.component';
import { MedicamentosSearchComponent } from '../../../pages/medicamentos/medicamentos-search/medicamentos-search.component';
import { PacientesSearchComponent } from '../../../pages/pacientes/pacientes-search/pacientes-search.component';
import { ProfesionalesSaludSearchComponent } from '../../../pages/profesionales-salud/profesionales-salud-search/profesionales-salud-search.component';
import { ProveedoresSearchComponent } from '../../../pages/proveedores/proveedores-search/proveedores-search.component';

interface Buscador {
  search(): void;
  showResults(): boolean;
}

const API = `${environment.api.baseurl}/api/v1`;

const PANTALLAS: [string, Type<Buscador>, string][] = [
  ['medicamentos', MedicamentosSearchComponent, `${API}/medicamentos`],
  ['laboratorios', LaboratoriosSearchComponent, `${API}/laboratorios`],
  ['pacientes', PacientesSearchComponent, `${API}/pacientes`],
  ['profesionales de salud', ProfesionalesSaludSearchComponent, `${API}/profesionalessalud`],
  ['proveedores', ProveedoresSearchComponent, `${API}/proveedores`],
];

function pagina(totalCount: number) {
  return { items: [], pageNumber: 1, totalPages: 1, totalCount };
}

for (const [nombre, componente, url] of PANTALLAS) {
  describe(`Empty states of ${nombre}`, () => {
    // Other init requests of the page are left unanswered: only the list endpoint matters here
    function crear(total: number) {
      TestBed.configureTestingModule({
        imports: [componente],
        providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideNoopAnimations(), provideTranslocoTesting()],
      });
      const fixture = TestBed.createComponent(componente);
      fixture.detectChanges();
      const httpMock = TestBed.inject(HttpTestingController);
      const lista = () => httpMock.expectOne(r => r.url.toLowerCase() === url.toLowerCase());
      lista().flush(pagina(total));
      fixture.detectChanges();
      const element = fixture.nativeElement as HTMLElement;
      const porId = (id: string) => element.querySelector<HTMLElement>(`[data-testid="${id}"]`);
      return { fixture, component: fixture.componentInstance, lista, porId };
    }

    it('invites to create the first record only when there is none', () => {
      const { porId } = crear(0);

      expect(porId('sin-registros')).not.toBeNull();
    });

    it('stays as before when there are records', () => {
      const { porId, component } = crear(3);

      expect(porId('sin-registros')).toBeNull();
      expect(component.showResults()).toBeFalse();
    });

    it('explains an empty search and lets the filters be cleared', () => {
      const { fixture, component, lista, porId } = crear(3);

      component.search();
      lista().flush(pagina(0));
      fixture.detectChanges();
      expect(porId('sin-coincidencias')).not.toBeNull();

      porId('limpiar-filtros')!.click();
      expect(component.showResults()).toBeFalse();
    });
  });
}
