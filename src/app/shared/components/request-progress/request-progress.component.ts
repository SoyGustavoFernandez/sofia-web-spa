import { DOCUMENT } from '@angular/common';
import { Component, effect, inject } from '@angular/core';
import { MatProgressBar } from '@angular/material/progress-bar';
import { PendingRequestsService } from '@shared/services/pending-requests.service';

// Thin bar on top of the screen while the API answers
@Component({
  selector: 'app-request-progress',
  standalone: true,
  imports: [MatProgressBar],
  template: `
    @if (pending.any()) {
      <mat-progress-bar mode="indeterminate" aria-hidden="true" />
    }
  `,
  styles: `
    :host {
      position: fixed;
      inset: 0 0 auto;
      z-index: 1000;
      pointer-events: none;
    }
  `,
})
export class RequestProgressComponent {
  protected readonly pending = inject(PendingRequestsService);

  constructor() {
    const page = inject(DOCUMENT).documentElement;
    // The styles use it to stop paging while a page of results is on its way
    effect(() => page.toggleAttribute('data-pending', this.pending.any()));
  }
}
