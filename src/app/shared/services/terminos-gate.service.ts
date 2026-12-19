import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { TerminosDialogComponent } from '@shared/components/terminos-dialog/terminos-dialog.component';
import { LegalService } from './legal.service';

// Asks the company administrator to accept the current terms; the API decides who is asked
@Injectable({ providedIn: 'root' })
export class TerminosGateService {
  private readonly legal = inject(LegalService);
  private readonly dialog = inject(MatDialog);

  verificar(): void {
    this.legal.getEstadoTerminos().subscribe({
      next: estado => {
        if (!estado.pendienteDeAceptar || this.dialog.openDialogs.length > 0) return;
        this.dialog.open(TerminosDialogComponent, { data: estado.version, disableClose: true, width: '480px' });
      },
      // A failed check must not block the work; it runs again on the next session
      error: () => undefined,
    });
  }
}
