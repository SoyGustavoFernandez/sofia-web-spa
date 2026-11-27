// Mirrors the backend EstadoCita enum (serialized as its numeric value)
export enum EstadoCita {
  Programada = 0,
  Atendida = 1,
  Cancelada = 2,
  NoAsistio = 3,
}

export const ESTADOS_CITA: readonly EstadoCita[] = [
  EstadoCita.Programada,
  EstadoCita.Atendida,
  EstadoCita.Cancelada,
  EstadoCita.NoAsistio,
];

// Status is shown with an icon and text, never by coloring the row
export const ICONO_ESTADO: Record<EstadoCita, string> = {
  [EstadoCita.Programada]: 'schedule',
  [EstadoCita.Atendida]: 'check_circle',
  [EstadoCita.Cancelada]: 'cancel',
  [EstadoCita.NoAsistio]: 'person_off',
};

export interface PaginatedList<T> {
  items: T[];
  pageNumber: number;
  totalPages: number;
  totalCount: number;
}

export interface Cita {
  id: string;
  pacienteId: string | null;
  pacienteNombre: string | null;
  pacienteContacto: string | null;
  servicioId: string;
  servicioNombre: string;
  precio: number;
  sucursalNombre: string;
  fechaHora: string;
  estado: EstadoCita;
  aceptaRecordatorio: boolean;
  dosis?: string | null;
  resultado?: string | null;
  ventaId?: string | null;
}

export interface SearchCitaParams {
  desde?: string;
  hasta?: string;
  estado?: EstadoCita;
  pacienteNombre?: string;
  pageNumber: number;
  pageSize: number;
}

export interface SaveCitaRequest {
  pacienteId: string;
  servicioId: string;
  fechaHora: string;
  aceptaRecordatorio: boolean;
}

// Joins the picked day and the time of the time picker into one instant of the user's time zone
export function unirFechaHora(fecha: Date, hora: Date): string {
  return new Date(
    fecha.getFullYear(),
    fecha.getMonth(),
    fecha.getDate(),
    hora.getHours(),
    hora.getMinutes()
  ).toISOString();
}
