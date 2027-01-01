import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { TranslocoModule, provideTranslocoScope } from '@jsverse/transloco';
import { MaterialModule } from '@shared/material.module';
import { rucValidator } from '@shared/utils/ruc.util';
import {
  TIPOS_DOCUMENTO_IDENTIDAD,
  documentoIdentidadValidator,
  tipoDocumentoKey,
} from '@shared/utils/tipo-documento.util';
import { TipoComprobante } from '../../../series-fiscales/models/serie-fiscal.model';
import {
  SunatClienteCorregido,
  SunatEstadoComprobante,
} from '../../models/sunat.model';

const RUC = '6';
const ANONIMO = '-';

// Corrects the customer of a rejected boleta or factura; closes with it, or with null when the person backs out
@Component({
  selector: 'app-reemitir-comprobante-dialog',
  standalone: true,
  templateUrl: './reemitir-comprobante-dialog.component.html',
  providers: [provideTranslocoScope('pos')],
  imports: [
    ReactiveFormsModule,
    MatDialogActions,
    MatDialogContent,
    MatDialogTitle,
    MaterialModule,
    TranslocoModule,
  ],
})
export class ReemitirComprobanteDialogComponent {
  readonly dialogRef = inject(
    MatDialogRef<
      ReemitirComprobanteDialogComponent,
      SunatClienteCorregido | null
    >
  );
  readonly comprobante = inject<SunatEstadoComprobante>(MAT_DIALOG_DATA);

  readonly esFactura =
    this.comprobante.tipoComprobante === TipoComprobante.Factura;
  readonly tiposDocumento = [ANONIMO, ...TIPOS_DOCUMENTO_IDENTIDAD];
  readonly tipoDocumentoKey = tipoDocumentoKey;

  readonly form = inject(FormBuilder).nonNullable.group({
    tipoDocumento: [
      this.esFactura ? RUC : this.comprobante.clienteTipoDocumento,
    ],
    numero: [
      this.comprobante.clienteNumero,
      [Validators.required, documentoIdentidadValidator()],
    ],
    nombre: [
      this.comprobante.clienteNombre,
      [Validators.required, Validators.maxLength(200)],
    ],
    direccion: [
      this.comprobante.clienteDireccion ?? '',
      Validators.maxLength(200),
    ],
  });

  constructor() {
    this.ajustarSegunTipo(this.form.controls.tipoDocumento.value);
    this.form.controls.tipoDocumento.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(tipo => this.ajustarSegunTipo(tipo));
  }

  // An anonymous boleta carries no number nor name of its own
  get anonimo(): boolean {
    return this.form.controls.tipoDocumento.value === ANONIMO;
  }

  onConfirm(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { tipoDocumento, numero, nombre, direccion } =
      this.form.getRawValue();
    this.dialogRef.close({
      tipoDocumento,
      numero: this.anonimo ? null : numero.trim(),
      nombre: this.anonimo ? null : nombre.trim(),
      direccion: this.esFactura ? direccion.trim() || null : null,
    });
  }

  private ajustarSegunTipo(tipo: string): void {
    const { numero, nombre } = this.form.controls;
    for (const control of [numero, nombre]) {
      if (tipo === ANONIMO) control.disable();
      else control.enable();
    }
    numero.setValidators([
      Validators.required,
      documentoIdentidadValidator(),
      ...(tipo === RUC ? [rucValidator] : []),
    ]);
    numero.updateValueAndValidity();
  }
}
