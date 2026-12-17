import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@environment/environment';
import {
  AuditoriaEvento,
  AuditoriaEventoDetalle,
  AuditoriaExportRequest,
  PaginatedList,
  SearchAuditoriaParams,
} from '../models/auditoria.model';

@Injectable({ providedIn: 'root' })
export class AuditoriaService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.api.baseurl}/api/v1/auditoria`;

  search(
    params: SearchAuditoriaParams
  ): Observable<PaginatedList<AuditoriaEvento>> {
    let httpParams = new HttpParams()
      .set('pageNumber', params.pageNumber)
      .set('pageSize', params.pageSize);
    if (params.fechaInicio)
      httpParams = httpParams.set('fechaInicio', params.fechaInicio);
    if (params.fechaFin)
      httpParams = httpParams.set('fechaFin', params.fechaFin);
    if (params.empleadoId)
      httpParams = httpParams.set('empleadoId', params.empleadoId);
    if (params.tipoAccion)
      httpParams = httpParams.set('tipoAccion', params.tipoAccion);
    return this.http.get<PaginatedList<AuditoriaEvento>>(this.base, {
      params: httpParams,
    });
  }

  getById(id: string): Observable<AuditoriaEventoDetalle> {
    return this.http.get<AuditoriaEventoDetalle>(`${this.base}/${id}`);
  }

  getTiposAccion(): Observable<string[]> {
    return this.http.get<string[]>(`${this.base}/tipos-accion`);
  }

  exportar(request: AuditoriaExportRequest): Observable<Blob> {
    return this.http.post(`${this.base}/exportar`, request, {
      responseType: 'blob',
    });
  }
}
