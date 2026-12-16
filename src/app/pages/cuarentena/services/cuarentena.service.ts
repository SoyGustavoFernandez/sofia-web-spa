import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@environment/environment';
import {
  ActaDestruccionDatos,
  AislarLoteRequest,
  CuarentenaFilters,
  CuarentenaSearchParams,
  PaginatedList,
  RegistroCuarentena,
  ResolucionCuarentena,
} from '../models/cuarentena.model';

@Injectable({ providedIn: 'root' })
export class CuarentenaService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.api.baseurl}/api/v1/digemid/cuarentena`;

  search(
    filter: CuarentenaSearchParams
  ): Observable<PaginatedList<RegistroCuarentena>> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filter)) {
      if (value !== undefined && value !== null && value !== '')
        params = params.set(key, value as string | number | boolean);
    }
    return this.http.get<PaginatedList<RegistroCuarentena>>(this.base, {
      params,
    });
  }

  aislar(body: AislarLoteRequest): Observable<string> {
    return this.http.post<string>(this.base, body);
  }

  resolver(
    registroIds: string[],
    resolucion: ResolucionCuarentena,
    acta: ActaDestruccionDatos | null
  ): Observable<string> {
    return this.http.post<string>(`${this.base}/resolver`, {
      registroIds,
      resolucion,
      acta,
    });
  }

  exportar(
    headers: string[],
    dateFormat: string,
    origenes: string[],
    estados: string[],
    filters: CuarentenaFilters
  ): Observable<Blob> {
    return this.http.post(
      `${this.base}/exportar`,
      { headers, dateFormat, origenes, estados, ...filters },
      { responseType: 'blob' }
    );
  }
}
