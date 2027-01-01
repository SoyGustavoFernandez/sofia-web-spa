import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@environment/environment';
import { Observable } from 'rxjs';
import { PaginatedList } from '../../proveedores/models/proveedor.model';
import {
  GuardarOrdenRequest,
  OrdenCompra,
  OrdenCompraResumen,
  RecibirOrdenRequest,
  SugerenciaProducto,
} from '../models/compra.model';

@Injectable({ providedIn: 'root' })
export class CompraService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.api.baseurl}/api/v1/compras`;

  search(params: { estado?: string; pageNumber: number; pageSize: number }): Observable<PaginatedList<OrdenCompraResumen>> {
    let httpParams = new HttpParams().set('pageNumber', params.pageNumber).set('pageSize', params.pageSize);
    if (params.estado) httpParams = httpParams.set('estado', params.estado);
    return this.http.get<PaginatedList<OrdenCompraResumen>>(this.base, { params: httpParams });
  }

  getById(id: string): Observable<OrdenCompra> {
    return this.http.get<OrdenCompra>(`${this.base}/${id}`);
  }

  sugerencias(productoIds: string[]): Observable<SugerenciaProducto[]> {
    let params = new HttpParams();
    for (const id of productoIds) params = params.append('productoIds', id);
    return this.http.get<SugerenciaProducto[]>(`${this.base}/sugerencias`, { params });
  }

  create(body: GuardarOrdenRequest): Observable<string> {
    return this.http.post<string>(this.base, body);
  }

  update(id: string, body: GuardarOrdenRequest): Observable<void> {
    return this.http.put<void>(`${this.base}/${id}`, { id, ...body });
  }

  enviar(id: string): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/enviar`, {});
  }

  anular(id: string): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/anular`, {});
  }

  cerrar(id: string): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/cerrar`, {});
  }

  recibir(id: string, body: RecibirOrdenRequest): Observable<string> {
    return this.http.post<string>(`${this.base}/${id}/recepciones`, { id, ...body });
  }

  pdf(id: string): Observable<Blob> {
    return this.http.get(`${this.base}/${id}/pdf`, { responseType: 'blob' });
  }
}
