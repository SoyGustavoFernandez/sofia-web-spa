import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@environment/environment';
import { FormatoImpresion } from '../../sucursales/models/sucursal.model';
import {
  SunatArchivo,
  SunatClienteCorregido,
  SunatComprobanteReemitido,
  SunatEstadoVenta,
} from '../models/sunat.model';

@Injectable({ providedIn: 'root' })
export class SunatService {
  private readonly http = inject(HttpClient);
  private readonly ventas = `${environment.api.baseurl}/api/v1/ventas`;
  private readonly comprobantes = `${environment.api.baseurl}/api/v1/sunat/comprobantes`;

  estadoVenta(ventaId: string): Observable<SunatEstadoVenta> {
    return this.http.get<SunatEstadoVenta>(`${this.ventas}/${ventaId}/sunat`);
  }

  pdf(comprobanteId: string, formato: FormatoImpresion): Observable<Blob> {
    const params = new HttpParams().set('format', formato);
    return this.http.get(`${this.comprobantes}/${comprobanteId}/pdf`, {
      params,
      responseType: 'blob',
    });
  }

  archivo(comprobanteId: string, tipo: SunatArchivo): Observable<Blob> {
    return this.http.get(`${this.comprobantes}/${comprobanteId}/${tipo}`, {
      responseType: 'blob',
    });
  }

  reintentar(comprobanteId: string): Observable<void> {
    return this.http.post<void>(
      `${this.comprobantes}/${comprobanteId}/reintentar`,
      null
    );
  }

  // Without a customer the new document keeps the one of the rejected document
  reemitir(
    comprobanteId: string,
    cliente: SunatClienteCorregido | null
  ): Observable<SunatComprobanteReemitido> {
    return this.http.post<SunatComprobanteReemitido>(
      `${this.comprobantes}/${comprobanteId}/reemitir`,
      { cliente }
    );
  }

  notaAnulacion(comprobanteId: string): Observable<SunatComprobanteReemitido> {
    return this.http.post<SunatComprobanteReemitido>(
      `${this.comprobantes}/${comprobanteId}/nota-anulacion`,
      null
    );
  }
}
