export interface PaginatedList<T> {
  items: T[];
  pageNumber: number;
  totalPages: number;
  totalCount: number;
}

export interface AuditoriaEvento {
  id: string;
  fechaHoraEvento: string;
  empleadoId: string;
  empleadoNombre: string;
  tipoAccion: string;
  tablaAfectada: string;
  registroIdAfectado: string;
  direccionIp: string | null;
}

export interface AuditoriaEventoDetalle extends AuditoriaEvento {
  payloadAnterior: string | null;
  payloadNuevo: string | null;
}

export interface AuditoriaFilters {
  fechaInicio?: string;
  fechaFin?: string;
  empleadoId?: string;
  tipoAccion?: string;
}

export interface SearchAuditoriaParams extends AuditoriaFilters {
  pageNumber: number;
  pageSize: number;
}

export interface AuditoriaExportRequest extends AuditoriaFilters {
  headers: string[];
  dateFormat: string;
  accionLabels: Record<string, string>;
}
