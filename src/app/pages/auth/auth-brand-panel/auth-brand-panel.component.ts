import { Component } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';

// Brand panel of the anonymous auth pages: a side panel on computers and a header on phones
@Component({
  selector: 'app-auth-brand-panel',
  standalone: true,
  imports: [TranslocoModule],
  templateUrl: './auth-brand-panel.component.html',
  styleUrl: './auth-brand-panel.component.scss',
})
export class AuthBrandPanelComponent {}
