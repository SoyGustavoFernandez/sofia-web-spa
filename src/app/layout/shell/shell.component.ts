import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatSidenavModule } from '@angular/material/sidenav';
import { RouterOutlet } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { map } from 'rxjs';
import { RequestProgressComponent } from '@shared/components/request-progress/request-progress.component';
import { KompilaFooterComponent } from '@shared/components/kompila-footer/kompila-footer.component';
import { TerminosGateService } from '@shared/services/terminos-gate.service';
import { SideMenuComponent } from '../side-menu/side-menu.component';
import { TopBarComponent } from '../top-bar/top-bar.component';

// Below this width the menu covers the page instead of sharing the row with it
const NARROW = '(max-width: 1023px)';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    RequestProgressComponent,
    KompilaFooterComponent,
    MatSidenavModule,
    RouterOutlet,
    SideMenuComponent,
    TopBarComponent,
    TranslocoModule,
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  readonly narrow = toSignal(
    inject(BreakpointObserver)
      .observe(NARROW)
      .pipe(map(state => state.matches)),
    { requireSync: true }
  );
  private readonly compactChosen = signal(false);
  private readonly drawerOpen = signal(false);

  readonly compact = computed(() => this.compactChosen() && !this.narrow());
  readonly opened = computed(() => !this.narrow() || this.drawerOpen());

  constructor() {
    inject(TerminosGateService).verificar();
  }

  toggleMenu(): void {
    (this.narrow() ? this.drawerOpen : this.compactChosen).update(
      value => !value
    );
  }

  // Also called when the drawer closes itself, with Escape or a tap outside
  closeDrawer(): void {
    this.drawerOpen.set(false);
  }
}
