export const PRECIO_MAXIMO = 99999.99;

export interface PaginatedList<T> {
  items: T[];
  pageNumber: number;
  totalPages: number;
  totalCount: number;
}

export interface ServicioCatalogo {
  id: string;
  nombre: string;
  precio: number;
  aplicaMedicamento: boolean;
  registraResultado: boolean;
  afectacionIgv?: number;
}

export interface SaveServicioCatalogoRequest {
  nombre: string;
  precio: number;
  aplicaMedicamento: boolean;
  registraResultado: boolean;
  afectacionIgv?: number;
}

export interface ServicioCatalogoFilters {
  nombre?: string;
  precioMin?: number;
  precioMax?: number;
}

export interface SearchServicioCatalogoParams extends ServicioCatalogoFilters {
  pageNumber: number;
  pageSize: number;
}
