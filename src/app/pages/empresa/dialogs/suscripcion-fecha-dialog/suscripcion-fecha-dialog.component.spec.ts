import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import {
  SuscripcionFechaDialogComponent,
  SuscripcionFechaDialogData,
  fechaBase,
  finDelDiaIso,
  sumarMeses,
} from './suscripcion-fecha-dialog.component';
import { PlanSuscripcion } from '../../models/empresa.model';
import { aceptarConfirmaciones } from '@shared/testing/confirmacion-testing.providers';

function setup(fechaVencimiento: string, plan?: PlanSuscripcion) {
  const dialogRef = jasmine.createSpyObj<MatDialogRef<SuscripcionFechaDialogComponent, string>>('MatDialogRef', ['close']);
  const data: SuscripcionFechaDialogData = { titleKey: 'activarTitulo', messageKey: 'activarMensaje', empresa: 'Botica Sol', fechaVencimiento, plan };
  aceptarConfirmaciones();
  TestBed.configureTestingModule({
    imports: [SuscripcionFechaDialogComponent],
    providers: [
      provideNoopAnimations(),
      provideNativeDateAdapter(),
      provideTranslocoTesting(),
      { provide: MatDialogRef, useValue: dialogRef },
      { provide: MAT_DIALOG_DATA, useValue: data },
    ],
  });
  const fixture = TestBed.createComponent(SuscripcionFechaDialogComponent);
  fixture.detectChanges();
  return { fixture, component: fixture.componentInstance, dialogRef, element: fixture.nativeElement as HTMLElement };
}

function hoy(): Date {
  const ahora = new Date();
  return new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
}

describe('SuscripcionFechaDialogComponent', () => {
  it('proposes one month from today when the company already expired', () => {
    const { component } = setup(new Date(2020, 0, 1).toISOString());

    expect(component.form.controls.fecha.value).toEqual(sumarMeses(hoy(), 1));
  });

  it('proposes one month after the current expiry when it is still in the future, so an early renewal loses no days', () => {
    const vence = new Date(hoy().getFullYear() + 1, 4, 20, 23, 59, 59);
    const { component } = setup(vence.toISOString());

    expect(component.form.controls.fecha.value).toEqual(new Date(vence.getFullYear(), 5, 20));
  });

  it('applies a shortcut from the same starting day and closes with the end of the chosen day', () => {
    const { fixture, component, dialogRef, element } = setup(new Date(2020, 0, 1).toISOString());

    element.querySelector<HTMLButtonElement>('[data-testid="atajo-12"]')!.click();
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('[data-testid="confirmar"]')!.click();

    const esperada = sumarMeses(hoy(), 12);
    expect(component.form.controls.fecha.value).toEqual(esperada);
    expect(dialogRef.close).toHaveBeenCalledOnceWith(finDelDiaIso(esperada));
  });

  it('does not close without a date', () => {
    const { component, dialogRef } = setup(new Date(2020, 0, 1).toISOString());
    component.form.controls.fecha.setValue(null);

    component.confirmar();

    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('closes with the chosen plan when activating', () => {
    const { component, dialogRef } = setup(new Date(2020, 0, 1).toISOString(), PlanSuscripcion.Botica);
    component.form.controls.plan.setValue(PlanSuscripcion.Farmacia);

    component.confirmar();

    expect(dialogRef.close).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({ plan: PlanSuscripcion.Farmacia, limiteSucursales: null }) as never,
    );
  });

  it('requires the three limits when switching to corporativo', () => {
    const { component, dialogRef } = setup(new Date(2020, 0, 1).toISOString(), PlanSuscripcion.Botica);
    component.form.patchValue({ plan: PlanSuscripcion.Corporativo, limiteSucursales: 20, limiteUsuarios: 50 });

    component.confirmar();
    expect(dialogRef.close).not.toHaveBeenCalled();

    component.form.controls.limiteLecturasIa.setValue(900);
    component.confirmar();
    expect(dialogRef.close).toHaveBeenCalledOnceWith(jasmine.objectContaining({ limiteLecturasIa: 900 }) as never);
  });

  it('closes with nothing when cancelled', () => {
    const { component, dialogRef } = setup(new Date(2020, 0, 1).toISOString());

    component.cancelar();

    expect(dialogRef.close).toHaveBeenCalledOnceWith();
  });
});

describe('fechaBase', () => {
  const HOY = new Date(2026, 10, 10, 15, 30);

  it('starts today when the expiry already passed', () => {
    expect(fechaBase(new Date(2026, 9, 1).toISOString(), HOY)).toEqual(new Date(2026, 10, 10));
  });

  it('starts on the current expiry day when it is still ahead', () => {
    expect(fechaBase(new Date(2026, 11, 5, 23, 59, 59).toISOString(), HOY)).toEqual(new Date(2026, 11, 5));
  });
});

describe('sumarMeses', () => {
  it('keeps the day of the month', () => {
    expect(sumarMeses(new Date(2026, 10, 10), 1)).toEqual(new Date(2026, 11, 10));
    expect(sumarMeses(new Date(2026, 10, 10), 12)).toEqual(new Date(2027, 10, 10));
  });

  it('falls back to the last day of a shorter month', () => {
    expect(sumarMeses(new Date(2027, 0, 31), 1)).toEqual(new Date(2027, 1, 28));
  });
});

describe('finDelDiaIso', () => {
  it('returns the last second of that local day', () => {
    const iso = finDelDiaIso(new Date(2026, 11, 10, 8, 0));

    expect(new Date(iso)).toEqual(new Date(2026, 11, 10, 23, 59, 59));
  });
});
