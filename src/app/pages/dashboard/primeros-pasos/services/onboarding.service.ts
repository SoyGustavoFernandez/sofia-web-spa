import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@environment/environment';
import { PrimerProductoRequest, PrimerosPasos } from '../models/onboarding.model';

@Injectable({ providedIn: 'root' })
export class OnboardingService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.api.baseurl}/api/v1/onboarding`;

  primerosPasos(): Observable<PrimerosPasos> {
    return this.http.get<PrimerosPasos>(`${this.base}/primeros-pasos`);
  }

  registrarPrimerProducto(body: PrimerProductoRequest): Observable<string> {
    return this.http.post<string>(`${this.base}/primer-producto`, body);
  }

  crearUnidadesBasicas(): Observable<number> {
    return this.http.post<number>(`${this.base}/unidades-basicas`, {});
  }
}
