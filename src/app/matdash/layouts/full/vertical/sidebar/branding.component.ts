import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-branding',
  standalone: true,
  imports: [RouterModule],
  template: `
    <a [routerLink]="['/']" class="branding-link">
      <img class="branding-icon" src="/brand/sofia.svg" width="32" height="32" alt="" />
      <span class="branding-text">SOFIA</span>
    </a>
  `,
  styles: [`
    .branding-link {
      display: flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      padding: 12px 16px;
    }

    .branding-icon {
      flex-shrink: 0;
    }

    .branding-text {
      font-family: 'Space Grotesk', Inter, sans-serif;
      font-size: 1.35rem;
      font-weight: 700;
      color: #0a1f36;
      white-space: nowrap;
    }
  `],
})
export class BrandingComponent {}
