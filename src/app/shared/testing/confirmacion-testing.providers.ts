import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';

// Answers every confirmation with "yes", for specs that click a button that asks first.
// The prototype is spied because each standalone component can get its own MatDialog.
export function aceptarConfirmaciones(): void {
  if (jasmine.isSpy(MatDialog.prototype.open)) return;
  spyOn(MatDialog.prototype, 'open').and.returnValue({
    afterClosed: () => of(true),
  } as MatDialogRef<unknown>);
}
