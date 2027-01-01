import { MatDialog } from '@angular/material/dialog';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '@shared/components/confirm-dialog/confirm-dialog.component';
import { Observable, filter, map } from 'rxjs';

// Emits once when the person accepts, and completes without a value when they back out
export function pedirConfirmacion(
  dialog: MatDialog,
  title: string,
  message: string
): Observable<void> {
  return dialog
    .open(ConfirmDialogComponent, {
      data: { title, message } as ConfirmDialogData,
      width: '420px',
      maxWidth: '95vw',
    })
    .afterClosed()
    .pipe(
      filter(aceptado => aceptado === true),
      map(() => undefined)
    );
}
