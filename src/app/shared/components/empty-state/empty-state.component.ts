import { Component, computed, input } from '@angular/core';
import { menuIcon } from './menu-icon.util';

// Explains why a screen has nothing to show; the actions are projected so each page keeps its own permissions
@Component({
  selector: 'app-empty-state',
  standalone: true,
  template: `
    <span class="iconify empty-state__icon" [attr.data-icon]="icon()"></span>
    <h4 class="empty-state__title">{{ title() }}</h4>
    @if (text()) {
      <p class="empty-state__text">{{ text() }}</p>
    }
    <ng-content />
  `,
  styleUrl: './empty-state.component.scss',
})
export class EmptyStateComponent {
  // Menu route of the screen, such as /lotes
  readonly menuRoute = input.required<string>();
  readonly title = input.required<string>();
  readonly text = input('');

  readonly icon = computed(() => menuIcon(this.menuRoute()));
}
