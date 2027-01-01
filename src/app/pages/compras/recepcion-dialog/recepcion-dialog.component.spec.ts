import { ElementRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { TranslocoService } from '@jsverse/transloco';
import { OrdenCompra } from '../models/compra.model';
import { CompraService } from '../services/compra.service';
import { RecepcionDialogComponent } from './recepcion-dialog.component';

describe('RecepcionDialogComponent', () => {
  const service = jasmine.createSpyObj<CompraService>('CompraService', ['recibir']);

  function crear(): RecepcionDialogComponent {
    service.recibir.calls.reset();
    const orden = { lineas: [{ id: 'a', cantidad: 6, cantidadRecibida: 11, costoUnitario: 40 }, { id: 'b', cantidad: 4, cantidadRecibida: 0, costoUnitario: 7 }] };
    TestBed.configureTestingModule({
      providers: [
        { provide: ElementRef, useValue: new ElementRef(document.createElement('div')) },
        { provide: CompraService, useValue: service },
        { provide: MAT_DIALOG_DATA, useValue: orden as OrdenCompra },
        { provide: MatDialogRef, useValue: {} },
        { provide: TranslocoService, useValue: { translate: (key: string) => key } },
        { provide: ErrorNotifierService, useValue: jasmine.createSpyObj('ErrorNotifierService', ['showError']) },
      ],
    });
    return TestBed.runInInjectionContext(() => new RecepcionDialogComponent());
  }

  it('flags only the missing fields of the rows being received', () => {
    const dialog = crear();

    dialog.guardar();

    const [completa, pendiente] = dialog.grupos.map(g => g.filas.at(0).controls);
    expect(completa.numeroLote.invalid).toBeFalse();
    expect(pendiente.numeroLote.invalid).toBeTrue();
    expect(pendiente.fechaCaducidad.invalid).toBeTrue();
    expect(pendiente.costoUnitario.invalid).toBeFalse();
    expect(service.recibir).not.toHaveBeenCalled();
  });

  it('marks as complete a line that already got everything ordered', () => {
    const dialog = crear();

    expect(dialog.grupos.map(g => dialog.completo(g.linea))).toEqual([true, false]);
  });
});
