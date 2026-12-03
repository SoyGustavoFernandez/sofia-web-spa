import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '@environment/environment';
import {
  CantidadPresentacion,
  Disponibilidad,
  LoteDespacho,
  Opcion,
  PaginaTransferencias,
  Transferencia,
} from '../models/transferencia.model';

@Injectable({ providedIn: 'root' })
export class TransferenciaService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.api.baseurl + '/api/v1/transferencias';
  buscar(
    pageNumber: number,
    pageSize: number,
    estado: string,
    requierenMiAtencion: boolean,
    sucursalFiltroId: string
  ) {
    return this.http.get<PaginaTransferencias>(this.base, {
      params: {
        pageNumber,
        pageSize,
        requierenMiAtencion,
        ...(estado ? { estado } : {}),
        ...(sucursalFiltroId ? { sucursalFiltroId } : {}),
      },
    });
  }
  exportar(
    headers: string[],
    dateFormat: string,
    estados: Record<string, string>,
    estado: string,
    requierenMiAtencion: boolean,
    sucursalFiltroId: string
  ) {
    return this.http.post(
      this.base + '/exportar',
      {
        headers,
        dateFormat,
        estados,
        estado: estado ? Object.keys(estados).indexOf(estado) : null,
        requierenMiAtencion,
        sucursalFiltroId: sucursalFiltroId || null,
      },
      { responseType: 'blob' }
    );
  }
  detalle(id: string) {
    return this.http.get<Transferencia>(this.base + '/' + id);
  }
  retorno(id: string) {
    return this.http.post<string>(this.base + '/' + id + '/retorno', {});
  }
  opciones(
    tipo: 'sucursales' | 'presentaciones' | 'lotes',
    texto = '',
    productoId = ''
  ) {
    return this.http.get<Opcion[]>(this.base + '/opciones', {
      params: { tipo, texto, ...(productoId ? { productoId } : {}) },
    });
  }
  disponible(
    sucursalId: string,
    productoId: string,
    presentacionId: string | null
  ) {
    return this.http.get<Disponibilidad>(this.base + '/disponibilidad', {
      params: {
        sucursalId,
        productoId,
        ...(presentacionId ? { presentacionId } : {}),
      },
    });
  }
  crear(
    contraparteId: string,
    esPedido: boolean,
    lineas: CantidadPresentacion[]
  ) {
    return this.http.post<string>(this.base, {
      contraparteId,
      esPedido,
      lineas,
    });
  }
  aceptar(id: string, lineas: CantidadPresentacion[]) {
    return this.http.put<void>(this.base + '/' + id + '/aceptar', lineas);
  }
  modificar(id: string, lineas: CantidadPresentacion[]) {
    return this.http.put<void>(this.base + '/' + id + '/modificar', lineas);
  }
  despachar(id: string, lotes: LoteDespacho[]) {
    return this.http.put<void>(this.base + '/' + id + '/despachar', lotes);
  }
  recibir(id: string, lineas: { loteId: string; cantidadRecibida: number }[]) {
    return this.http.put<void>(this.base + '/' + id + '/recibir', lineas);
  }
  cerrar(id: string, accion: 'cancelar' | 'cerrar-diferencia', motivo: string) {
    return this.http.put<void>(this.base + '/' + id + '/' + accion, { motivo });
  }
}
