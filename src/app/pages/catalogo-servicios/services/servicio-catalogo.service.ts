import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@environment/environment';
import {
  PaginatedList,
  SaveServicioCatalogoRequest,
  SearchServicioCatalogoParams,
  ServicioCatalogo,
  ServicioCatalogoFilters,
} from '../models/servicio-catalogo.model';

@Injectable({ providedIn: 'root' })
export class ServicioCatalogoService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.api.baseurl}/api/v1/catalogoservicios`;

  search(params: SearchServicioCatalogoParams): Observable<PaginatedList<ServicioCatalogo>> {
    let httpParams = new HttpParams().set('pageNumber', params.pageNumber).set('pageSize', params.pageSize);
    if (params.nombre) httpParams = httpParams.set('nombre', params.nombre);
    if (params.precioMin != null) httpParams = httpParams.set('precioMin', params.precioMin);
    if (params.precioMax != null) httpParams = httpParams.set('precioMax', params.precioMax);
    return this.http.get<PaginatedList<ServicioCatalogo>>(this.base, { params: httpParams });
  }

  getById(id: string): Observable<ServicioCatalogo> {
    return this.http.get<ServicioCatalogo>(`${this.base}/${id}`);
  }

  create(body: SaveServicioCatalogoRequest): Observable<string> {
    return this.http.post<string>(this.base, body);
  }

  update(id: string, body: SaveServicioCatalogoRequest): Observable<void> {
    return this.http.put<void>(`${this.base}/${id}`, { id, ...body });
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  exportar(headers: string[], filters: ServicioCatalogoFilters): Observable<Blob> {
    return this.http.post(`${this.base}/exportar`, { headers, ...filters }, { responseType: 'blob' });
  }
}
