export interface PaginatedList<T> {
  items: T[];
  pageNumber: number;
  totalPages: number;
  totalCount: number;
}

export interface MedicamentoListItem {
  id: string;
  codigoNacional: string;
  nombreComercial: string;
  laboratorioId: string;
  laboratorioNombre: string;
  unidadBaseId: string;
  unidadBaseNombre: string;
  condicionVenta: number;
  precioVentaBase: number | null;
  stockTotal: number | null;
  // Sold before its inventory is loaded, so there is no quantity to show
  sinControlStock?: boolean;
}

export interface StockSucursalDto {
  sucursalId: string;
  sucursalNombre: string;
  cantidadFisica: number;
}

export interface MedicamentoDetail {
  id: string;
  codigoNacional: string;
  nombreComercial: string;
  laboratorioId: string;
  laboratorioNombre: string;
  unidadBaseId: string;
  unidadBaseNombre: string;
  condicionVenta: number;
  precioVentaBase: number | null;
  afectacionIgv?: number;
  stockTotal: number | null;
  stockPorSucursal: StockSucursalDto[] | null;
}

export interface SearchMedicamentoParams {
  codigoNacional?: string;
  nombreComercial?: string;
  laboratorioNombre?: string;
  unidadBaseNombre?: string;
  condicionVenta?: number;
  incluirStock?: boolean;
  ordenarPorMasVendidos?: boolean;
  soloStockVendibleEnMiSucursal?: boolean;
  pageNumber: number;
  pageSize: number;
}

export interface CreateMedicamentoRequest {
  afectacionIgv?: number;
  codigoNacional: string;
  nombreComercial: string;
  laboratorioId: string;
  unidadBaseId: string;
  condicionVenta: number;
  precioVentaBase: number;
}

export interface UpdateMedicamentoRequest {
  afectacionIgv?: number;
  codigoNacional: string;
  nombreComercial: string;
  laboratorioId: string;
  unidadBaseId: string;
  condicionVenta: number;
  precioVentaBase: number;
}
