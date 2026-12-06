export interface PaginatedList<T> {
  items: T[];
  pageNumber: number;
  totalPages: number;
  totalCount: number;
}

export interface SucursalListItem {
  id: string;
  nombre: string;
  direccionFisica: string;
  numeroLicencia: string;
  gerenteNombre: string | null;
}

// Branch the signed-in user may operate on (every tenant branch for Admin)
export interface SucursalPermitida {
  id: string;
  nombre: string;
}

export const FORMATOS_IMPRESION = ['a4', 'ticket80', 'ticket58'] as const;
export type FormatoImpresion = (typeof FORMATOS_IMPRESION)[number];
export const FORMATO_IMPRESION_DEFAULT: FormatoImpresion = 'ticket80';

export interface SucursalDetail {
  codigoEstablecimiento?: string | null;
  formatoImpresion?: FormatoImpresion;
  id: string;
  nombre: string;
  direccionFisica: string;
  numeroLicencia: string;
  gerenteId: string | null;
  gerenteNombre: string | null;
}

export interface CreateSucursalRequest {
  codigoEstablecimiento?: string;
  formatoImpresion?: FormatoImpresion;
  nombre: string;
  direccionFisica: string;
  numeroLicencia: string;
  gerenteId?: string;
}

export interface UpdateSucursalRequest {
  // An empty string clears the stored code, a missing value keeps it
  codigoEstablecimiento?: string;
  formatoImpresion?: FormatoImpresion;
  nombre: string;
  direccionFisica: string;
  numeroLicencia: string;
  gerenteId?: string | null;
}

export interface SearchSucursalParams {
  nombre?: string;
  numeroLicencia?: string;
  direccionFisica?: string;
  pageNumber: number;
  pageSize: number;
}

export interface EmpleadoItem {
  id: string;
  nombre_Completo: string;
}
