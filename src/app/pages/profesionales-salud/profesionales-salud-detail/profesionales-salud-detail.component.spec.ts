import { AbstractControl } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { activatedRouteStub } from '@shared/testing/activated-route-stub';
import { providePermissions } from '@shared/testing/permissions-testing.providers';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { ProfesionalesSaludDetailComponent } from './profesionales-salud-detail.component';

// Limits must match the API, which rejects anything longer
describe('ProfesionalesSaludDetailComponent — field limits', () => {
  function create(): ProfesionalesSaludDetailComponent {
    TestBed.configureTestingModule({
      imports: [ProfesionalesSaludDetailComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNoopAnimations(),
        provideTranslocoTesting(),
        providePermissions([]),
        { provide: ActivatedRoute, useValue: activatedRouteStub({}) },
      ],
    });
    const fixture = TestBed.createComponent(ProfesionalesSaludDetailComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  ([
    ['nombrePrescriptor', 150],
    ['direccionClinica', 255],
  ] as [string, number][]).forEach(([field, max]) => {
    it('rejects ${field} longer than  characters', () => {
      const control: AbstractControl = create().form.get(field)!;

      control.setValue('x'.repeat(max));
      expect(control.hasError('maxlength')).toBeFalse();
      control.setValue('x'.repeat(max + 1));
      expect(control.hasError('maxlength')).toBeTrue();
    });
  });
});