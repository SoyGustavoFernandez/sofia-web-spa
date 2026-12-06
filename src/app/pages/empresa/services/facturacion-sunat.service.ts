import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@environment/environment';
import {
  ConfiguracionSunat,
  GuardarConfiguracionSunatRequest,
} from '../models/facturacion-sunat.model';

@Injectable({ providedIn: 'root' })
export class FacturacionSunatService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.api.baseurl}/api/v1/empresas`;

  obtener(empresaId: string): Observable<ConfiguracionSunat> {
    return this.http.get<ConfiguracionSunat>(
      `${this.base}/${empresaId}/facturacion-sunat`
    );
  }

  guardar(
    empresaId: string,
    body: GuardarConfiguracionSunatRequest
  ): Observable<void> {
    return this.http.put<void>(
      `${this.base}/${empresaId}/facturacion-sunat`,
      body
    );
  }
}
