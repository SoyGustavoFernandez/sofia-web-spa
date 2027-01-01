import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { By } from '@angular/platform-browser';
import { TranslocoService } from '@jsverse/transloco';
import { Subject } from 'rxjs';
import { ConfirmarDirective } from './confirmar.directive';

@Component({
  standalone: true,
  imports: [ConfirmarDirective],
  template:
    '<button appConfirmar="guardar" [confirmarSi]="valido" (confirmado)="veces = veces + 1"></button>',
})
class HostComponent {
  valido = true;
  veces = 0;
}

describe('ConfirmarDirective', () => {
  let respuesta: Subject<boolean>;
  let dialog: jasmine.SpyObj<MatDialog>;

  function pulsar(valido: boolean): HostComponent {
    respuesta = new Subject<boolean>();
    dialog = jasmine.createSpyObj<MatDialog>('MatDialog', ['open']);
    dialog.open.and.returnValue({ afterClosed: () => respuesta } as never);
    TestBed.configureTestingModule({
      providers: [
        { provide: MatDialog, useValue: dialog },
        {
          provide: TranslocoService,
          useValue: { translate: (key: string) => key },
        },
      ],
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.valido = valido;
    fixture.detectChanges();
    fixture.debugElement.query(By.css('button')).nativeElement.click();
    return fixture.componentInstance;
  }

  it('runs the action only after the person accepts', () => {
    const host = pulsar(true);
    expect(host.veces).toBe(0);
    respuesta.next(true);
    expect(host.veces).toBe(1);
  });

  it('does nothing when the person backs out', () => {
    const host = pulsar(true);
    respuesta.next(false);
    expect(host.veces).toBe(0);
  });

  it('skips the question when there is nothing to confirm yet', () => {
    const host = pulsar(false);
    expect(dialog.open).not.toHaveBeenCalled();
    expect(host.veces).toBe(1);
  });
});
