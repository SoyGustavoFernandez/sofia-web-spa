import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@environment/environment';
import { DatosTitular, EstadoTerminos, GuardarDatosTitularRequest } from '@shared/models/legal.model';

@Injectable({ providedIn: 'root' })
export class LegalService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.api.baseurl}/api/v1/legal`;

  // Anonymous on the API: the legal pages are read before having an account
  getTitular(): Observable<DatosTitular> {
    return this.http.get<DatosTitular>(`${this.base}/titular`);
  }

  guardarTitular(request: GuardarDatosTitularRequest): Observable<void> {
    return this.http.put<void>(`${this.base}/titular`, request);
  }

  getEstadoTerminos(): Observable<EstadoTerminos> {
    return this.http.get<EstadoTerminos>(`${this.base}/terminos/estado`);
  }

  aceptarTerminos(version: string): Observable<void> {
    return this.http.post<void>(`${this.base}/terminos/aceptar`, { version });
  }
}
