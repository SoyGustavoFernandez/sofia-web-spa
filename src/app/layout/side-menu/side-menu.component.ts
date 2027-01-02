import {
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { take } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { isPlatformRoute, routeModule } from '@core/auth/route-permissions';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { allowedGroups } from '../navigation/allowed-groups';
import { NAV_GROUPS } from '../navigation/nav-groups';

@Component({
  selector: 'app-side-menu',
  standalone: true,
  imports: [
    MatIconButton,
    MatIcon,
    MatTooltip,
    RouterLink,
    RouterLinkActive,
    TranslocoModule,
  ],
  templateUrl: './side-menu.component.html',
  styleUrl: './side-menu.component.scss',
  host: { '[class.compact]': 'compact()' },
})
export class SideMenuComponent {
  // Only the icons are shown, with the names as tooltips
  readonly compact = input(false);
  readonly closable = input(false);
  readonly closed = output<void>();

  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);

  // Recomputes once the permissions arrive; routes without a module (dashboard) are always shown
  readonly groups = computed(() =>
    allowedGroups(NAV_GROUPS, route => {
      if (isPlatformRoute(route)) return this.auth.esAdminPlataforma();
      const modulo = routeModule(route);
      return !modulo || this.auth.hasPermission(modulo);
    })
  );

  // Waits for the whole list, so the position it scrolls to is the final one
  protected reveal(link: HTMLElement): void {
    afterNextRender(
      { read: () => link.scrollIntoView({ block: 'nearest' }) },
      { injector: this.injector }
    );
  }

  constructor() {
    const notifier = inject(ErrorNotifierService);
    const transloco = inject(TranslocoService);
    this.auth.loadPermissions().subscribe({
      error: () =>
        transloco
          .selectTranslate('errors.permissionsLoad')
          .pipe(take(1))
          .subscribe(message => notifier.showError(message)),
    });
  }
}
