import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@environment/environment';
import { Observable } from 'rxjs';
import { PaginatedList } from '../../proveedores/models/proveedor.model';
import { CuentaDetalle, CuentaPorPagar, RegistrarPagoRequest, ResumenPorPagar } from '../models/cuenta-por-pagar.model';

@Injectable({ providedIn: 'root' })
export class CuentaPorPagarService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.api.baseurl}/api/v1/cuentasporpagar`;

  search(params: { filtro?: string; proveedorId?: string; pageNumber: number; pageSize: number }): Observable<PaginatedList<CuentaPorPagar>> {
    let httpParams = new HttpParams().set('pageNumber', params.pageNumber).set('pageSize', params.pageSize);
    if (params.filtro) httpParams = httpParams.set('filtro', params.filtro);
    if (params.proveedorId) httpParams = httpParams.set('proveedorId', params.proveedorId);
    return this.http.get<PaginatedList<CuentaPorPagar>>(this.base, { params: httpParams });
  }

  resumen(): Observable<ResumenPorPagar> {
    return this.http.get<ResumenPorPagar>(`${this.base}/resumen`);
  }

  getById(id: string): Observable<CuentaDetalle> {
    return this.http.get<CuentaDetalle>(`${this.base}/${id}`);
  }

  pagar(id: string, body: RegistrarPagoRequest): Observable<string> {
    return this.http.post<string>(`${this.base}/${id}/pagos`, { cuentaId: id, ...body });
  }

  anularPago(id: string, pagoId: string): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/pagos/${pagoId}/anular`, {});
  }
}
