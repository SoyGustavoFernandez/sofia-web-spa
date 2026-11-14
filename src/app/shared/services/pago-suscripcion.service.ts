import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@environment/environment';
import { ConfiguracionPago, GuardarConfiguracionPagoRequest } from '@shared/models/pago-suscripcion.model';

@Injectable({ providedIn: 'root' })
export class PagoSuscripcionService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.api.baseurl}/api/v1/plataforma/pago`;

  // Anonymous on the API: a blocked company reads it from the login page
  getConfiguracion(): Observable<ConfiguracionPago> {
    return this.http.get<ConfiguracionPago>(this.base);
  }

  guardarConfiguracion(request: GuardarConfiguracionPagoRequest): Observable<void> {
    const body = new FormData();
    body.append('whatsappNumero', request.whatsappNumero);
    if (request.yapeNumero) body.append('yapeNumero', request.yapeNumero);
    if (request.instrucciones) body.append('instrucciones', request.instrucciones);
    if (request.qr) body.append('qr', request.qr, request.qr.name);
    return this.http.put<void>(this.base, body);
  }
}
