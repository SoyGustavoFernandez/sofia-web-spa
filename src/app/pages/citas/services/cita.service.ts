import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@environment/environment';
import { CompraPaciente } from '../models/atencion.model';
import {
  Cita,
  EstadoCita,
  PaginatedList,
  SaveCitaRequest,
  SearchCitaParams,
} from '../models/cita.model';

@Injectable({ providedIn: 'root' })
export class CitaService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.api.baseurl}/api/v1/citas`;

  search(params: SearchCitaParams): Observable<PaginatedList<Cita>> {
    let httpParams = new HttpParams()
      .set('pageNumber', params.pageNumber)
      .set('pageSize', params.pageSize);
    if (params.desde) httpParams = httpParams.set('desde', params.desde);
    if (params.hasta) httpParams = httpParams.set('hasta', params.hasta);
    if (params.estado != null)
      httpParams = httpParams.set('estado', params.estado);
    if (params.pacienteNombre)
      httpParams = httpParams.set('pacienteNombre', params.pacienteNombre);
    return this.http.get<PaginatedList<Cita>>(this.base, {
      params: httpParams,
    });
  }

  getById(id: string): Observable<Cita> {
    return this.http.get<Cita>(`${this.base}/${id}`);
  }

  comprasPaciente(pacienteId: string): Observable<CompraPaciente[]> {
    return this.http.get<CompraPaciente[]>(
      `${this.base}/compras-paciente/${pacienteId}`
    );
  }

  programar(body: SaveCitaRequest): Observable<string> {
    return this.http.post<string>(this.base, body);
  }

  reprogramar(id: string, body: SaveCitaRequest): Observable<void> {
    return this.http.put<void>(`${this.base}/${id}`, { id, ...body });
  }

  cerrar(id: string, estado: EstadoCita): Observable<void> {
    return this.http.put<void>(`${this.base}/${id}/estado/${estado}`, {});
  }
}
