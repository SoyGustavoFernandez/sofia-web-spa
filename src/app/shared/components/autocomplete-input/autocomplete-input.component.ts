import {
  Component,
  DestroyRef,
  OnInit,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoModule } from '@jsverse/transloco';
import {
  Observable,
  Subject,
  catchError,
  map,
  of,
  switchMap,
  tap,
  timer,
} from 'rxjs';

const TYPING_PAUSE_MS = 400;

// Text field that searches while the person types and only accepts a record of the list
@Component({
  selector: 'app-autocomplete-input',
  standalone: true,
  imports: [
    MatAutocompleteModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    TranslocoModule,
  ],
  templateUrl: './autocomplete-input.component.html',
})
export class AutocompleteInputComponent<T> implements OnInit {
  readonly fetch = input.required<(query: string) => Observable<T[]>>();
  readonly displayWith = input.required<(option: T) => string>();
  readonly placeholder = input('');
  // Name of the record that is already saved; showing it does not count as a selection
  readonly initialText = input('');
  readonly minLength = input(2);

  // The chosen record, or null once the text stops being the one of a record
  readonly selectedChanges = output<T | null>();

  protected readonly text = new FormControl<T | string>('', {
    nonNullable: true,
  });
  protected readonly options = signal<T[]>([]);
  protected readonly searching = signal(false);

  private readonly destroyRef = inject(DestroyRef);
  private readonly queries = new Subject<string>();
  // Text of the record in use; anything else in the field is unfinished typing
  private accepted = '';

  constructor() {
    effect(() => this.show(this.initialText()));
  }

  ngOnInit(): void {
    this.queries
      .pipe(
        tap(() => this.options.set([])),
        switchMap(query => this.search(query)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(found => {
        this.searching.set(false);
        this.options.set(found);
      });
  }

  // Empties the field for the next record without reporting a change
  clear(): void {
    this.show('');
  }

  protected readonly label = (value: T | string | null): string => {
    if (typeof value === 'string') return value;
    return value === null ? '' : this.displayWith()(value);
  };

  protected onFocus(): void {
    if (this.minLength() === 0 && !this.searching()) this.queries.next('');
  }

  protected onInput(): void {
    if (this.accepted) {
      this.accepted = '';
      this.selectedChanges.emit(null);
    }
    this.queries.next(this.typed());
  }

  protected onSelected(option: T): void {
    this.accepted = this.label(option);
    this.selectedChanges.emit(option);
  }

  protected onBlur(): void {
    if (this.typed() !== this.accepted) this.show('');
  }

  private show(text: string): void {
    this.accepted = text;
    this.text.setValue(text);
    this.options.set([]);
  }

  private typed(): string {
    return this.label(this.text.value).trim();
  }

  private search(query: string): Observable<T[]> {
    const enough = query.length >= this.minLength();
    this.searching.set(enough);
    if (!enough) return of([]);
    return timer(query ? TYPING_PAUSE_MS : 0).pipe(
      switchMap(() => this.fetch()(query)),
      map(found => found ?? []),
      catchError(() => of([]))
    );
  }
}
