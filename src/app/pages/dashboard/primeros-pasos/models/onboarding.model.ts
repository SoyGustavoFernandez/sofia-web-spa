export interface PrimerosPasos {
  mostrar: boolean;
  sucursalId: string | null;
  serieBoleta: boolean;
  productoConStock: boolean;
  cajaAbierta: boolean;
  equipoAgregado: boolean;
}

export type ProductoSinStockRequest = Omit<PrimerProductoRequest, 'numeroLote' | 'fechaCaducidad' | 'cantidad'>;

export interface PrimerProductoRequest {
  codigoNacional: string;
  nombreComercial: string;
  laboratorioNombre: string;
  unidadBaseId: string;
  condicionVenta: number;
  precioVentaBase: number;
  numeroLote: string;
  fechaCaducidad: string;
  cantidad: number;
}
