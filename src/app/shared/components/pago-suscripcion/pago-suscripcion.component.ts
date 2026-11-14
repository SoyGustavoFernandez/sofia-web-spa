import { Component, OnInit, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslocoModule, provideTranslocoScope } from '@jsverse/transloco';
import { ConfiguracionPago } from '@shared/models/pago-suscripcion.model';
import { PagoSuscripcionService } from '@shared/services/pago-suscripcion.service';

// Groups a phone number in threes so it is easy to type into a wallet app
export function formatoNumero(numero: string): string {
  return numero.replace(/(\d{3})(?=\d)/g, '$1 ');
}

export function whatsappUrl(numero: string, mensaje: string): string {
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

// How to pay the subscription: QR, wallet number and a WhatsApp link to send the payment screenshot
@Component({
  selector: 'app-pago-suscripcion',
  standalone: true,
  templateUrl: './pago-suscripcion.component.html',
  styleUrl: './pago-suscripcion.component.scss',
  providers: [provideTranslocoScope('suscripcion')],
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule, TranslocoModule],
})
export class PagoSuscripcionComponent implements OnInit {
  private readonly service = inject(PagoSuscripcionService);

  // Whichever is known identifies the payer in the WhatsApp message: the company inside the app, the username at login
  readonly empresa = input('');
  readonly usuario = input('');

  readonly cargando = signal(true);
  readonly error = signal(false);
  readonly configuracion = signal<ConfiguracionPago | null>(null);

  readonly formatoNumero = formatoNumero;
  readonly whatsappUrl = whatsappUrl;

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(false);
    this.service.getConfiguracion().subscribe({
      next: configuracion => {
        this.configuracion.set(configuracion);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      },
    });
  }

  sinConfigurar(configuracion: ConfiguracionPago): boolean {
    return !configuracion.whatsappNumero && !configuracion.yapeNumero && !configuracion.qrDataUrl;
  }
}
