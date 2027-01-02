import { OverlayContainer } from '@angular/cdk/overlay';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { firstValueFrom } from 'rxjs';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from './confirm-dialog.component';

describe('ConfirmDialogComponent', () => {
  function open(data: ConfirmDialogData) {
    TestBed.configureTestingModule({
      providers: [provideNoopAnimations(), provideTranslocoTesting()],
    });
    const ref = TestBed.inject(MatDialog).open(ConfirmDialogComponent, {
      data,
    });
    ref.componentRef?.changeDetectorRef.detectChanges();
    const panel = TestBed.inject(OverlayContainer).getContainerElement();
    return {
      ref,
      panel,
      buttons: Array.from(panel.querySelectorAll('button')),
    };
  }

  it('closes with true only when the person accepts', async () => {
    const { ref, buttons } = open({
      title: 'Eliminar',
      message: '¿Continuar?',
    });

    buttons[1].click();

    expect(await firstValueFrom(ref.afterClosed())).toBeTrue();
  });

  it('closes with false when the person cancels', async () => {
    const { ref, buttons } = open({
      title: 'Eliminar',
      message: '¿Continuar?',
    });

    buttons[0].click();

    expect(await firstValueFrom(ref.afterClosed())).toBeFalse();
  });

  it('shows the texts of the caller instead of the default ones', () => {
    const { panel, buttons } = open({
      title: 'Eliminar lote',
      message: 'No se puede deshacer',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Volver',
    });

    expect(panel.textContent).toContain('Eliminar lote');
    expect(panel.textContent).toContain('No se puede deshacer');
    expect(buttons.map(b => b.textContent?.trim())).toEqual([
      'Volver',
      'Sí, eliminar',
    ]);
  });
});
