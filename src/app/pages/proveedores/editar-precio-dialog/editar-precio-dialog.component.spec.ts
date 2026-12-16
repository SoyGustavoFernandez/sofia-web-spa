import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { environment } from '@environment/environment';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { EditarPrecioDialogComponent } from './editar-precio-dialog.component';

describe('EditarPrecioDialogComponent', () => {
  it('sends the corrected values and closes the dialog', () => {
    const dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);
    TestBed.configureTestingModule({
      imports: [EditarPrecioDialogComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideTranslocoTesting(),
        { provide: MatDialogRef, useValue: dialogRef },
        {
          provide: MAT_DIALOG_DATA,
          useValue: {
            id: 'p1',
            productoNombre: 'X',
            costoPorUnidadBase: 10,
            leadTimeDias: 2,
            cantidadMinCompra: 1,
          },
        },
        {
          provide: ErrorNotifierService,
          useValue: jasmine.createSpyObj('ErrorNotifierService', [
            'showSuccess',
            'showError',
          ]),
        },
      ],
    });
    const fixture = TestBed.createComponent(EditarPrecioDialogComponent);
    fixture.componentInstance.form.patchValue({ costoPorUnidadBase: 8.5 });

    fixture.componentInstance.save();

    const request = TestBed.inject(HttpTestingController).expectOne(
      `${environment.api.baseurl}/api/v1/proveedores/precios/p1`
    );
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      costoPorUnidadBase: 8.5,
      leadTimeDias: 2,
      cantidadMinCompra: 1,
    });
    request.flush('p1');
    expect(dialogRef.close).toHaveBeenCalledOnceWith(true);
  });
});
