import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { TerminosGateService } from '@shared/services/terminos-gate.service';
import { BehaviorSubject } from 'rxjs';
import { ShellComponent } from './shell.component';

describe('ShellComponent', () => {
  const verificar = jasmine.createSpy('verificar');
  let width: BehaviorSubject<BreakpointState>;

  function create(narrow: boolean): ShellComponent {
    width = new BehaviorSubject<BreakpointState>({
      matches: narrow,
      breakpoints: {},
    });
    TestBed.configureTestingModule({
      providers: [
        { provide: BreakpointObserver, useValue: { observe: () => width } },
        { provide: TerminosGateService, useValue: { verificar } },
      ],
    });
    return TestBed.runInInjectionContext(() => new ShellComponent());
  }

  it('checks the pending terms when it starts', () => {
    verificar.calls.reset();
    create(false);

    expect(verificar).toHaveBeenCalledTimes(1);
  });

  it('keeps the menu open on wide screens and only changes its size', () => {
    const shell = create(false);

    shell.toggleMenu();

    expect(shell.opened()).toBeTrue();
    expect(shell.compact()).toBeTrue();
  });

  it('opens and closes the drawer on narrow screens', () => {
    const shell = create(true);
    expect(shell.opened()).toBeFalse();

    shell.toggleMenu();
    expect(shell.opened()).toBeTrue();
    expect(shell.compact()).toBeFalse();

    shell.closeDrawer();
    expect(shell.opened()).toBeFalse();
  });

  it('shows the full menu in the drawer even if it was compact on a wide screen', () => {
    const shell = create(false);
    shell.toggleMenu();

    width.next({ matches: true, breakpoints: {} });

    expect(shell.compact()).toBeFalse();
    expect(shell.opened()).toBeFalse();
  });
});
