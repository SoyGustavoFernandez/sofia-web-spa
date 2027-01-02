import { Component } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';

/** Signature of Kompila, the same in all its products. */
@Component({
  selector: 'app-kompila-footer',
  standalone: true,
  imports: [TranslocoModule],
  template: `
    <footer data-testid="kompila-footer">
      <span>© {{ year }} Kompila Farmacia</span>
      <a href="https://kompila.pe" target="_blank" rel="noopener">
        <img src="/brand/kompi.webp" width="24" height="24" alt="" />
        {{ 'footer.developedBy' | transloco }}
      </a>
    </footer>
  `,
  styleUrl: './kompila-footer.component.scss',
})
export class KompilaFooterComponent {
  readonly year = new Date().getFullYear();
}
