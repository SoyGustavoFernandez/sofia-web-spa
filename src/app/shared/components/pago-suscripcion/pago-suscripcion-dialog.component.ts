import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { TranslocoModule } from '@jsverse/transloco';
import { PagoSuscripcionComponent } from './pago-suscripcion.component';

export interface PagoSuscripcionDialogData {
  empresa: string;
}

@Component({
  selector: 'app-pago-suscripcion-dialog',
  standalone: true,
  imports: [MatButtonModule, MatDialogModule, TranslocoModule, PagoSuscripcionComponent],
  template: `
    <mat-dialog-content>
      <app-pago-suscripcion [empresa]="data.empresa" />
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close type="button">{{ 'actions.close' | transloco }}</button>
    </mat-dialog-actions>
  `,
})
export class PagoSuscripcionDialogComponent {
  readonly data = inject<PagoSuscripcionDialogData>(MAT_DIALOG_DATA);
}
