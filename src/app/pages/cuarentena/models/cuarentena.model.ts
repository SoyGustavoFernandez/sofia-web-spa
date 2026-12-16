export type EstadoCuarentena =
  'Retenido' | 'Liberado' | 'Destruido' | 'Devuelto';
export type ResolucionCuarentena = Exclude<EstadoCuarentena, 'Retenido'>;

export const ESTADOS_CUARENTENA: EstadoCuarentena[] = [
  'Retenido',
  'Liberado',
  'Destruido',
  'Devuelto',
];

export interface RegistroCuarentena {
  id: string;
  sucursalId: string;
  sucursalNombre: string;
  loteId: string;
  numeroLote: string;
  productoNombre: string;
  fechaCaducidad: string | null;
  cantidadAislada: number;
  motivoAislamiento: string;
  estadoResolucion: EstadoCuarentena;
  fechaIngresoCuarentena: string;
  esDevolucion: boolean;
}

export interface CuarentenaFilters {
  sucursalId?: string;
  estadoResolucion?: EstadoCuarentena;
  fechaInicio?: string;
  fechaFin?: string;
  productoNombre?: string;
  numeroLote?: string;
  esDevolucion?: boolean;
}

export interface CuarentenaSearchParams extends CuarentenaFilters {
  pageNumber: number;
  pageSize: number;
}

export interface ActaDestruccionDatos {
  numeroResolucionInterna: string;
  empresaResiduosBiocontaminados: string;
  manifiestoTransporteDoc: string | null;
  fechaEjecucion: string;
  regenteResponsableId: string;
}

export interface AislarLoteRequest {
  loteId: string;
  cantidadAislada: number;
  motivoAislamiento: string;
}

export interface PaginatedList<T> {
  items: T[];
  pageNumber: number;
  totalPages: number;
  totalCount: number;
}
