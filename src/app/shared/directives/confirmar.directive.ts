import { Directive, HostListener, inject, input, output } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { TranslocoService } from '@jsverse/transloco';
import { pedirConfirmacion } from '@shared/utils/confirmar.util';

// Asks before running what a button does: <button appConfirmar="guardar" (confirmado)="save()">
@Directive({ selector: '[appConfirmar]', standalone: true })
export class ConfirmarDirective {
  private readonly dialog = inject(MatDialog);
  private readonly transloco = inject(TranslocoService);

  // Key under "confirmar" in the global translations
  readonly appConfirmar = input.required<string>();
  // False runs the action at once, so an invalid form shows its errors instead of asking
  readonly confirmarSi = input(true);
  readonly confirmado = output<void>();

  // A submit button must not send the form on its own, Enter included
  @HostListener('click', ['$event'])
  alHacerClic(event: Event): void {
    event.preventDefault();
    if (!this.confirmarSi()) {
      this.confirmado.emit();
      return;
    }
    const clave = `confirmar.${this.appConfirmar()}`;
    pedirConfirmacion(
      this.dialog,
      this.transloco.translate(`${clave}.titulo`),
      this.transloco.translate(`${clave}.mensaje`)
    ).subscribe(() => this.confirmado.emit());
  }
}
