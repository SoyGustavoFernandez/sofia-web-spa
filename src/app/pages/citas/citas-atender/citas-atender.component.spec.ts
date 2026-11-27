import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { of } from 'rxjs';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { ServicioCatalogoService } from '../../catalogo-servicios/services/servicio-catalogo.service';
import { PacienteService } from '../../pacientes/services/paciente.service';
import { OrigenMedicamento } from '../models/atencion.model';
import { AtencionPendienteService } from '../services/atencion-pendiente.service';
import { CitaService } from '../services/cita.service';
import { CitasAtenderComponent } from './citas-atender.component';

describe('CitasAtenderComponent', () => {
  const paciente = { id: 'p1', nombreApellidos: 'Rosa', docIdentidadGub: '1', tipoDocumento: '1', fechaNacimiento: '', contactoPrimario: null };
  const servicios = [
    { id: 'curacion', nombre: 'Curación', precio: 4, aplicaMedicamento: false, registraResultado: false },
    { id: 'inyeccion', nombre: 'Inyectable', precio: 5, aplicaMedicamento: true, registraResultado: false },
  ];
  let notifier: jasmine.SpyObj<ErrorNotifierService>;
  let router: jasmine.SpyObj<Router>;

  function crear(): CitasAtenderComponent {
    notifier = jasmine.createSpyObj<ErrorNotifierService>(['showError']);
    router = jasmine.createSpyObj<Router>(['navigate']);
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({}) } } },
        { provide: CitaService, useValue: { comprasPaciente: () => of([]) } },
        { provide: ServicioCatalogoService, useValue: { search: () => of({ items: servicios }) } },
        { provide: PacienteService, useValue: {} },
        { provide: TranslocoService, useValue: { translate: (key: string) => key } },
        { provide: ErrorNotifierService, useValue: notifier },
      ],
    });
    const component = TestBed.runInInjectionContext(() => new CitasAtenderComponent());
    component.ngOnInit();
    return component;
  }

  it('preselects nothing', () => {
    const component = crear();

    expect(component.form.getRawValue()).toEqual({ servicioId: '', origen: null, compra: null, medicamentoTraido: '', dosis: '', resultado: '' });
  });

  it('goes to checkout without a patient when the service records nothing', () => {
    const component = crear();
    component.form.controls.servicioId.setValue('curacion');

    component.continuar();

    expect(TestBed.inject(AtencionPendienteService).tomar()?.datos.servicioId).toBe('curacion');
    expect(router.navigate).toHaveBeenCalledWith(['/pos/nueva']);
  });

  it('asks for the patient, the origin and the dose of a medicine service', () => {
    const component = crear();
    component.form.controls.servicioId.setValue('inyeccion');

    component.continuar();
    component.elegirPaciente(paciente);
    component.continuar();
    component.form.controls.origen.setValue(OrigenMedicamento.CompradoAhora);
    component.continuar();

    expect(notifier.showError.calls.allArgs()).toEqual([['citas.detail.elige-paciente'], ['citas.atender.elige-origen'], ['citas.atender.falta-dosis']]);
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
