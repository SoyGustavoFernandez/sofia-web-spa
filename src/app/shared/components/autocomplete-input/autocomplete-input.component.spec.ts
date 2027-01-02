import { OverlayContainer } from '@angular/cdk/overlay';
import {
  ComponentFixture,
  TestBed,
  fakeAsync,
  tick,
} from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { Observable, of, throwError } from 'rxjs';
import { AutocompleteInputComponent } from './autocomplete-input.component';

interface Persona {
  nombre: string;
}

const ANA: Persona = { nombre: 'Ana Pérez' };

describe('AutocompleteInputComponent', () => {
  let fixture: ComponentFixture<AutocompleteInputComponent<Persona>>;
  let fetch: jasmine.Spy<(query: string) => Observable<Persona[]>>;
  let changes: (Persona | null)[];

  const field = () =>
    (fixture.nativeElement as HTMLElement).querySelector(
      'input'
    ) as HTMLInputElement;
  const options = () =>
    Array.from(
      TestBed.inject(OverlayContainer)
        .getContainerElement()
        .querySelectorAll<HTMLElement>('mat-option')
    );

  function type(text: string): void {
    field().dispatchEvent(new Event('focusin'));
    field().value = text;
    field().dispatchEvent(new Event('input'));
    fixture.detectChanges();
    tick(400);
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AutocompleteInputComponent],
      providers: [provideNoopAnimations(), provideTranslocoTesting()],
    });
    fetch = jasmine.createSpy('fetch').and.returnValue(of([ANA]));
    changes = [];
    fixture = TestBed.createComponent(AutocompleteInputComponent<Persona>);
    fixture.componentRef.setInput('fetch', fetch);
    fixture.componentRef.setInput('displayWith', (p: Persona) => p.nombre);
    fixture.componentInstance.selectedChanges.subscribe(value =>
      changes.push(value)
    );
  });

  it('searches after a pause and reports the chosen record', fakeAsync(() => {
    fixture.detectChanges();

    type('ana');
    options()[0].click();
    fixture.detectChanges();
    tick();

    expect(fetch).toHaveBeenCalledOnceWith('ana');
    expect(changes).toEqual([ANA]);
    expect(field().value).toBe('Ana Pérez');
  }));

  it('does not search until there are enough letters', fakeAsync(() => {
    fixture.detectChanges();

    type('a');

    expect(fetch).not.toHaveBeenCalled();
  }));

  it('shows the saved name without reporting it, and reports null when it is edited', fakeAsync(() => {
    fixture.componentRef.setInput('initialText', 'Ana Pérez');
    fixture.detectChanges();
    tick();
    field().dispatchEvent(new Event('blur'));
    expect(field().value).toBe('Ana Pérez');
    expect(changes).toEqual([]);

    type('Ana P');

    expect(changes).toEqual([null]);
  }));

  it('empties the field when the person leaves without choosing', fakeAsync(() => {
    fixture.detectChanges();
    type('ana');

    field().dispatchEvent(new Event('blur'));

    expect(field().value).toBe('');
  }));

  it('offers the list on focus when no letters are required', fakeAsync(() => {
    fixture.componentRef.setInput('minLength', 0);
    fixture.detectChanges();

    field().dispatchEvent(new Event('focus'));
    tick();

    expect(fetch).toHaveBeenCalledOnceWith('');
  }));

  it('keeps searching after a failed search', fakeAsync(() => {
    fixture.detectChanges();
    fetch.and.returnValue(throwError(() => new Error('500')));
    type('ana');
    fetch.and.returnValue(of([ANA]));

    type('anab');

    expect(options().length).toBe(1);
  }));

  it('empties the field on request without reporting a change', fakeAsync(() => {
    fixture.componentRef.setInput('initialText', 'Ana Pérez');
    fixture.detectChanges();

    fixture.componentInstance.clear();

    expect(field().value).toBe('');
    expect(changes).toEqual([]);
  }));
});
