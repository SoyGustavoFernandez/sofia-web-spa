import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

// Explains why a screen has nothing to show; the actions are projected so each page keeps its own permissions
@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <mat-icon class="empty-state__icon">{{ icon() }}</mat-icon>
    <h4 class="empty-state__title">{{ title() }}</h4>
    <p class="empty-state__text">{{ text() }}</p>
    <ng-content />
  `,
  styleUrl: './empty-state.component.scss',
})
export class EmptyStateComponent {
  readonly icon = input.required<string>();
  readonly title = input.required<string>();
  readonly text = input.required<string>();
}
