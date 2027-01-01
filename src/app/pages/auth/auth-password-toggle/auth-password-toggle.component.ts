import { Component, input, output } from '@angular/core';

// Eye button inside a password field; pressed while the password is visible
@Component({
  selector: 'app-auth-password-toggle',
  standalone: true,
  template: `
    <button
      type="button"
      [attr.aria-label]="label()"
      [attr.aria-pressed]="!hidden()"
      (click)="toggled.emit()">
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path
          d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
        <circle cx="12" cy="12" r="3" />
        @if (!hidden()) {
          <path d="M4 20 20 4" />
        }
      </svg>
    </button>
  `,
  styles: `
    button {
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
      padding: 0;
      border: 0;
      border-radius: 9px;
      background: none;
      color: #3e5773;
      cursor: pointer;
    }

    button:hover {
      color: #0a1f36;
    }

    button:focus-visible {
      outline: 2px solid #046cb8;
      outline-offset: -4px;
    }

    svg {
      fill: none;
      stroke: currentColor;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class AuthPasswordToggleComponent {
  readonly hidden = input.required<boolean>();
  readonly label = input.required<string>();
  readonly toggled = output<void>();
}
