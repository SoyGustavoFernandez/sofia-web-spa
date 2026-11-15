import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@environment/environment';
import {
  Devolucion,
  DevolucionConDetalle,
  DevolucionExportFilters,
  DevolucionFilter,
  PaginatedList,
} from '../models/devolucion.model';

@Injectable({ providedIn: 'root' })
export class DevolucionService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.api.baseurl}/api/v1/devoluciones`;

  search(filter: DevolucionFilter): Observable<PaginatedList<Devolucion>> {
    let params = new HttpParams().set('pageNumber', filter.pageNumber).set('pageSize', filter.pageSize);
    if (filter.fechaInicio) params = params.set('fechaInicio', filter.fechaInicio);
    if (filter.fechaFin) params = params.set('fechaFin', filter.fechaFin);
    // The enums travel as numbers and 0 is a valid value, so only undefined and null are left out
    if (filter.metodoReembolso !== undefined && filter.metodoReembolso !== null) params = params.set('metodoReembolso', filter.metodoReembolso);
    if (filter.destino !== undefined && filter.destino !== null) params = params.set('destino', filter.destino);
    if (filter.motivoSunatCatalogo) params = params.set('motivoSunatCatalogo', filter.motivoSunatCatalogo);
    if (filter.numeroNotaCredito) params = params.set('numeroNotaCredito', filter.numeroNotaCredito);
    if (filter.empleadoAutorizaId) params = params.set('empleadoAutorizaId', filter.empleadoAutorizaId);
    if (filter.montoMin !== undefined && filter.montoMin !== null) params = params.set('montoMin', filter.montoMin);
    if (filter.montoMax !== undefined && filter.montoMax !== null) params = params.set('montoMax', filter.montoMax);
    return this.http.get<PaginatedList<Devolucion>>(this.base, { params });
  }

  getById(id: string): Observable<DevolucionConDetalle> {
    return this.http.get<DevolucionConDetalle>(`${this.base}/${id}`);
  }

  exportar(headers: string[], dateFormat: string, filters: DevolucionExportFilters): Observable<Blob> {
    return this.http.post(`${this.base}/exportar`, { headers, dateFormat, ...filters }, { responseType: 'blob' });
  }
}
