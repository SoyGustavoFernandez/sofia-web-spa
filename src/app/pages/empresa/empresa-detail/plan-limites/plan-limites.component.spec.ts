import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { environment } from '@environment/environment';
import { LECTURA_RECETAS_IA } from '@core/config/lectura-recetas-ia.token';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { EmpresaDto, EstadoEmpresa, PlanSuscripcion } from '../../models/empresa.model';
import { PlanLimitesComponent } from './plan-limites.component';

const BASE = `${environment.api.baseurl}/api/v1/empresas/emp-1/suscripcion`;

const EMPRESA: EmpresaDto = {
  id: 'emp-1',
  nombre: 'Botica Sol',
  ruc: null,
  estado: EstadoEmpresa.Activo,
  fechaInicioTrial: '2026-11-01T00:00:00Z',
  fechaVencimiento: '2027-12-01T00:00:00Z',
  estaVigente: true,
  cantidadSucursales: 1,
  exigirRegistroReceta: false,
  plan: PlanSuscripcion.Farmacia,
  limites: { sucursales: 4, usuarios: 10, lecturasIa: 100 },
  limiteSucursales: 4,
  limiteUsuarios: null,
  limiteLecturasIa: null,
};

function setup(editable = true, empresa: EmpresaDto = EMPRESA, lecturaIa = true) {
  TestBed.configureTestingModule({
    imports: [PlanLimitesComponent],
    providers: [provideHttpClient(), provideHttpClientTesting(), provideNoopAnimations(), provideTranslocoTesting(), { provide: LECTURA_RECETAS_IA, useValue: lecturaIa }],
  });
  const notifier = TestBed.inject(ErrorNotifierService);
  spyOn(notifier, 'showSuccess');
  const fixture = TestBed.createComponent(PlanLimitesComponent);
  fixture.componentRef.setInput('empresa', empresa);
  fixture.componentRef.setInput('editable', editable);
  fixture.detectChanges();
  const query = (id: string) => (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`);
  return { query, component: fixture.componentInstance, httpMock: TestBed.inject(HttpTestingController), notifier };
}

describe('PlanLimitesComponent', () => {
  it('starts from the stored overrides and saves them', () => {
    const { component, httpMock, notifier } = setup();
    component.form.controls.limiteUsuarios.setValue(12);

    component.guardarLimites();

    const req = httpMock.expectOne(`${BASE}/limites`);
    expect(req.request.body).toEqual({ limiteSucursales: 4, limiteUsuarios: 12, limiteLecturasIa: null });
    req.flush(null);
    expect(notifier.showSuccess).toHaveBeenCalledOnceWith('empresa.suscripcion.limitesOk');
  });

  it('shows the company its plan and limits without any control', () => {
    const { query } = setup(false);

    expect(query('plan-limites')?.textContent).toContain('empresa.suscripcion.planTitulo');
    expect(query('limites-vigentes')).not.toBeNull();
    expect(query('plan-prueba')).toBeNull();
    expect(query('guardar-limites')).toBeNull();
    expect(query('agregar-lecturas')).toBeNull();
  });

  it('tells a company on trial that the plan is the chosen one, not yet contracted', () => {
    const { query } = setup(false, { ...EMPRESA, estado: EstadoEmpresa.TrialActivo });

    expect(query('plan-limites')?.textContent).toContain('empresa.suscripcion.planElegidoTitulo');
    expect(query('plan-prueba')).not.toBeNull();
  });

  it('fills each bar with what is used, up to the whole of it', () => {
    const { component } = setup(false);

    expect(component.porcentaje(1, 4)).toBe(25);
    expect(component.porcentaje(5, 3)).toBe(100);
    expect(component.porcentaje(0, 0)).toBe(100);
  });

  it('shows how much of each limit is used', () => {
    const { query } = setup(false, { ...EMPRESA, consumo: { sucursales: 2, usuarios: 7, lecturasIa: 0 } });

    const texto = query('limites-vigentes')?.textContent?.replace(/\s+/g, ' ');
    expect(texto).toContain('2 empresa.suscripcion.deMaximo');
    expect(texto).toContain('7 empresa.suscripcion.deMaximo');
  });

  it('shows the AI readings as something to come, without figures or controls, while prescription reading is off', () => {
    const { query } = setup(true, EMPRESA, false);

    expect(query('limites-vigentes')?.textContent).toContain('generic-labels.soon');
    expect(query('limites-vigentes')?.textContent).not.toContain('empresa.suscripcion.lecturasPorPeriodo');
    expect(query('limite-lecturas')).toBeNull();
    expect(query('agregar-lecturas')).toBeNull();
    expect(query('guardar-limites')).not.toBeNull();
  });

  it('adds reading packs', () => {
    const { component, httpMock } = setup();
    component.paquetes.setValue(2);

    component.agregarLecturas();

    expect(httpMock.expectOne(`${BASE}/lecturas-ia`).request.body).toEqual({ paquetes: 2 });
  });

  it('sends nothing with a value out of range', () => {
    const { component, httpMock } = setup();
    component.form.controls.limiteSucursales.setValue(0);
    component.paquetes.setValue(0);

    component.guardarLimites();
    component.agregarLecturas();

    httpMock.expectNone(() => true);
  });
});
