import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Observable, of, throwError } from 'rxjs';
import { EstadoTerminos } from '@shared/models/legal.model';
import { LegalService } from './legal.service';
import { TerminosGateService } from './terminos-gate.service';

function setup(respuesta: Observable<EstadoTerminos>) {
  const dialog = jasmine.createSpyObj<MatDialog>('MatDialog', ['open'], { openDialogs: [] });
  TestBed.configureTestingModule({
    providers: [
      { provide: MatDialog, useValue: dialog },
      { provide: LegalService, useValue: { getEstadoTerminos: () => respuesta } },
    ],
  });
  TestBed.inject(TerminosGateService).verificar();
  return dialog;
}

describe('TerminosGateService', () => {
  it('opens a dialog that cannot be dismissed when the acceptance is pending', () => {
    const dialog = setup(of({ version: 'v1', pendienteDeAceptar: true }));

    expect(dialog.open).toHaveBeenCalledOnceWith(jasmine.any(Function), jasmine.objectContaining({ data: 'v1', disableClose: true }));
  });

  it('stays out of the way when there is nothing to accept', () => {
    expect(setup(of({ version: 'v1', pendienteDeAceptar: false })).open).not.toHaveBeenCalled();
  });

  it('does not block the work when the check fails', () => {
    expect(setup(throwError(() => new Error('offline'))).open).not.toHaveBeenCalled();
  });
});
