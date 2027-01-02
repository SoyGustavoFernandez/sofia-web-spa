import { Component, inject, input } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { Location } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';

export interface BreadcrumbItem {
  label: string;
  route?: string;
  isActive?: boolean;
}

// Title of a page with the path that leads to it
@Component({
  selector: 'app-page-header',
  standalone: true,
  imports: [MatIcon, MatIconButton, RouterLink, TranslocoModule],
  templateUrl: './page-header.component.html',
  styleUrl: './page-header.component.scss',
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly breadcrumbItems = input<BreadcrumbItem[]>([]);
  readonly showBackButton = input(true);
  // Without a route, the button returns to the previous page of the browser
  readonly backRoute = input<string>();

  private readonly router = inject(Router);
  private readonly location = inject(Location);

  goBack(): void {
    const route = this.backRoute();
    if (route) void this.router.navigateByUrl(route);
    else this.location.back();
  }
}
