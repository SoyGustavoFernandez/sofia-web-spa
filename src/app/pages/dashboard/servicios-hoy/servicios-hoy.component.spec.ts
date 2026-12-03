import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { TranslocoService } from '@jsverse/transloco';
import { of } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { Cita, EstadoCita } from '../../citas/models/cita.model';
import { CitaService } from '../../citas/services/cita.service';
import { ServiciosHoyComponent } from './servicios-hoy.component';
import { telefonoWhatsApp } from './whatsapp.util';

describe('ServiciosHoyComponent', () => {
  const enMinutos = (minutos: number): string =>
    new Date(Date.now() + minutos * 60_000).toISOString();
  const cita = (cambios: Partial<Cita> = {}): Cita =>
    ({
      id: 'c1',
      pacienteNombre: 'Rosa',
      pacienteContacto: '987 654 321',
      servicioNombre: 'Presión',
      sucursalNombre: 'Sede',
      fechaHora: enMinutos(30),
      estado: EstadoCita.Programada,
      aceptaRecordatorio: true,
      ...cambios,
    }) as Cita;

  function crear(): ServiciosHoyComponent {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: CitaService,
          useValue: { search: () => of({ items: [cita()], totalCount: 1 }) },
        },
        {
          provide: AuthService,
          useValue: {
            hasPermission: () => true,
            nombreEmpresa: () => 'Botica Sol',
          },
        },
        {
          provide: MatDialog,
          useValue: {},
        },
        { provide: ErrorNotifierService, useValue: {} },
        {
          provide: TranslocoService,
          useValue: {
            selectTranslation: () => of({}),
            translate: (_: string, p: { botica: string }) =>
              `Hola de ${p.botica}`,
          },
        },
      ],
    });
    const component = TestBed.runInInjectionContext(
      () => new ServiciosHoyComponent()
    );
    component.ngOnChanges();
    return component;
  }

  it('builds the WhatsApp link with the country code and the message ready', () => {
    const component = crear();

    expect(component.enlaceRecordatorio(cita())).toBe(
      'https://wa.me/51987654321?text=Hola%20de%20Botica%20Sol'
    );
  });

  it('offers no reminder without consent, phone or a pending appointment', () => {
    const component = crear();

    expect(
      component.enlaceRecordatorio(cita({ aceptaRecordatorio: false }))
    ).toBeNull();
    expect(
      component.motivoSinRecordatorio(cita({ aceptaRecordatorio: false }))
    ).toBe('dashboard.serviciosHoy.noAcepta');
    expect(
      component.motivoSinRecordatorio(cita({ pacienteContacto: null }))
    ).toBe('dashboard.serviciosHoy.sinTelefono');
    expect(
      component.enlaceRecordatorio(cita({ estado: EstadoCita.Atendida }))
    ).toBeNull();
  });

  it('highlights only the pending appointments of the next hour', () => {
    const component = crear();

    expect(component.esPronto(cita())).toBeTrue();
    expect(component.esPronto(cita({ fechaHora: enMinutos(90) }))).toBeFalse();
    expect(component.esPronto(cita({ fechaHora: enMinutos(-5) }))).toBeFalse();
    expect(
      component.esPronto(cita({ estado: EstadoCita.Cancelada }))
    ).toBeFalse();
  });

  it('offers no reminder once the appointment time has passed', () => {
    const component = crear();
    // Half a minute of margin, so the elapsed whole minutes do not depend on how fast the test runs
    const atrasada = cita({ fechaHora: enMinutos(-5.5) });

    expect(component.atraso(atrasada)).toBe('5 min');
    expect(component.enlaceRecordatorio(atrasada)).toBeNull();
    expect(component.motivoSinRecordatorio(atrasada)).toBeNull();
  });

  it('only accepts Peruvian mobile numbers', () => {
    expect(telefonoWhatsApp('+51 987-654-321')).toBe('51987654321');
    expect(telefonoWhatsApp('014567890')).toBeNull();
    expect(telefonoWhatsApp('maria@correo.com')).toBeNull();
  });
});
