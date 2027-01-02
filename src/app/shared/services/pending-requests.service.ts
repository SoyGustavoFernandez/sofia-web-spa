import { Injectable, computed, signal, untracked } from '@angular/core';

// Counts the calls to the API that have not finished yet
@Injectable({ providedIn: 'root' })
export class PendingRequestsService {
  private readonly count = signal(0);

  readonly any = computed(() => this.count() > 0);

  // A template can start a call while it renders, as the translations do
  start(): void {
    untracked(() => this.count.update(n => n + 1));
  }

  finish(): void {
    untracked(() => this.count.update(n => Math.max(0, n - 1)));
  }
}
