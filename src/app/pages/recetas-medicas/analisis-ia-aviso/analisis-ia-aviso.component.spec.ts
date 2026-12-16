import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { RecetaMedicaService } from '../services/receta-medica.service';
import { AnalisisIaAvisoComponent } from './analisis-ia-aviso.component';

describe('AnalisisIaAvisoComponent', () => {
  function setup(activo: boolean, puedeCambiar: boolean) {
    const service = jasmine.createSpyObj<RecetaMedicaService>(
      'RecetaMedicaService',
      ['getAnalisisIa', 'configurarAnalisisIa']
    );
    service.getAnalisisIa.and.returnValue(of({ activo, puedeCambiar }));
    service.configurarAnalisisIa.and.returnValue(of(undefined));

    TestBed.configureTestingModule({
      imports: [
        AnalisisIaAvisoComponent,
        TranslocoTestingModule.forRoot({
          langs: { es: {} },
          translocoConfig: { defaultLang: 'es' },
        }),
      ],
      providers: [
        { provide: RecetaMedicaService, useValue: service },
        {
          provide: ErrorNotifierService,
          useValue: jasmine.createSpyObj('ErrorNotifierService', ['showError']),
        },
      ],
    });

    const fixture = TestBed.createComponent(AnalisisIaAvisoComponent);
    fixture.detectChanges();
    return { fixture, service, host: fixture.nativeElement as HTMLElement };
  }

  it('does not let an admin activate before accepting the notice', () => {
    const { fixture, service } = setup(false, true);

    fixture.componentInstance.configurar(true);
    expect(service.configurarAnalisisIa).not.toHaveBeenCalled();

    fixture.componentInstance.acepta.set(true);
    fixture.componentInstance.configurar(true);
    expect(service.configurarAnalisisIa).toHaveBeenCalledOnceWith(true, true);
  });

  it('shows the activation button only to an admin', () => {
    const { host } = setup(false, false);

    expect(
      host.querySelector('[data-testid="analisis-ia-inactivo"]')
    ).not.toBeNull();
    expect(
      host.querySelector('[data-testid="analisis-ia-activar"]')
    ).toBeNull();
  });
});
