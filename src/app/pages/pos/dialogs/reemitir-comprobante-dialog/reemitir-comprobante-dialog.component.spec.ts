import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { ReemitirComprobanteDialogComponent } from './reemitir-comprobante-dialog.component';

function setup(comprobante: Record<string, unknown>) {
  const ref = jasmine.createSpyObj<MatDialogRef<unknown>>('MatDialogRef', [
    'close',
  ]);
  TestBed.configureTestingModule({
    imports: [ReemitirComprobanteDialogComponent],
    providers: [
      provideNoopAnimations(),
      provideTranslocoTesting(),
      { provide: MatDialogRef, useValue: ref },
      { provide: MAT_DIALOG_DATA, useValue: comprobante },
    ],
  });
  const fixture = TestBed.createComponent(ReemitirComprobanteDialogComponent);
  fixture.detectChanges();
  return { component: fixture.componentInstance, ref };
}

describe('ReemitirComprobanteDialogComponent', () => {
  it('asks for a RUC with a valid check digit on a factura', () => {
    const { component, ref } = setup({
      tipoComprobante: 1,
      clienteTipoDocumento: '6',
      clienteNumero: '20999999991',
      clienteNombre: 'Clinica Ficticia SAC',
      clienteDireccion: null,
    });

    component.onConfirm();
    expect(ref.close).not.toHaveBeenCalled();

    component.form.controls.numero.setValue('20999999990');
    component.onConfirm();
    expect(ref.close).toHaveBeenCalledOnceWith({
      tipoDocumento: '6',
      numero: '20999999990',
      nombre: 'Clinica Ficticia SAC',
      direccion: null,
    });
  });

  it('sends no number nor name for an anonymous boleta', () => {
    const { component, ref } = setup({
      tipoComprobante: 2,
      clienteTipoDocumento: '1',
      clienteNumero: '123',
      clienteNombre: 'Persona Ficticia',
      clienteDireccion: null,
    });

    component.form.controls.tipoDocumento.setValue('-');
    component.onConfirm();

    expect(ref.close).toHaveBeenCalledOnceWith({
      tipoDocumento: '-',
      numero: null,
      nombre: null,
      direccion: null,
    });
  });
});
