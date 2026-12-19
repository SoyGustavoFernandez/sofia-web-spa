import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { DatosTitular } from '@shared/models/legal.model';
import { LegalService } from '@shared/services/legal.service';

type Documento = 'terminos' | 'privacidad';

// Section order of each document; titles and texts live in the legal translations
export const SECCIONES: Record<Documento, readonly string[]> = {
  terminos: [
    'titular', 'registro', 'cuentas', 'pago', 'cancelacion', 'reembolsos', 'vencimiento', 'obligaciones',
    'ia', 'sunat', 'disponibilidad', 'propiedad', 'encargo', 'responsabilidad', 'cambios',
  ],
  privacidad: [
    'titular', 'datos', 'roles', 'finalidades', 'sensibles', 'proveedores', 'ia', 'conservacion',
    'derechos', 'seguridad', 'cookies', 'cambios',
  ],
};

@Component({
  selector: 'app-legal-page',
  standalone: true,
  imports: [RouterModule, TranslocoModule],
  providers: [provideTranslocoScope('legal')],
  templateUrl: './legal-page.component.html',
  styleUrl: './legal-page.component.scss',
})
export class LegalPageComponent implements OnInit {
  private readonly legal = inject(LegalService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly transloco = inject(TranslocoService);

  readonly documento = inject(ActivatedRoute).snapshot.data['documento'] as Documento;
  readonly secciones = SECCIONES[this.documento];

  private readonly titular = signal<DatosTitular | null>(null);
  // Optional for the owner, so its whole clause is left out when empty
  readonly ruc = computed(() => this.titular()?.ruc ?? '');
  readonly sinTitular = computed(() => this.titular() !== null && !this.titular()?.razonSocial);

  ngOnInit(): void {
    this.legal.getTitular().subscribe({
      next: titular => this.titular.set(titular),
      error: () => this.notifier.showError(this.transloco.translate('legal.loadError')),
    });
  }

  // Missing values show a visible placeholder instead of an empty gap inside a legal sentence
  parametros(sinDato: string, conRuc: string): Record<string, string> {
    const titular = this.titular();
    return {
      razonSocial: titular?.razonSocial || sinDato,
      conRuc,
      domicilio: titular?.domicilio || sinDato,
      correo: titular?.correo || sinDato,
      telefono: titular?.telefono || sinDato,
    };
  }
}
