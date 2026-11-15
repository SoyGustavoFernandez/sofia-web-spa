import { DestinoDevolucion, MetodoPago } from '../../pos/models/venta.model';

// SUNAT catalog 09 reasons the returns module can issue: 06 total return and 07 return by item
export const MOTIVOS_DEVOLUCION: readonly string[] = ['06', '07'];

// ventaId is the sale whose receipt the return credits; montoNotaCredito is the gross amount credited and montoReembolsado what left the drawer
export interface Devolucion {
  id: string;
  comprobanteOrigenId: string;
  empleadoAutorizaId: string;
  fechaDevolucion: string;
  motivoSunatCatalogo: string;
  sustentoDescriptivo: string;
  ventaId: string | null;
  codigoVenta: string | null;
  numeroNotaCredito: string | null;
  clienteNombre: string;
  empleadoAutorizaNombre: string;
  sucursalNombre: string | null;
  montoNotaCredito: number | null;
  montoReembolsado: number | null;
  // Enum name of the backend (Efectivo, YapePlin, Tarjeta or Transferencia)
  metodoReembolso: string | null;
}

export interface DevolucionLinea {
  id: string;
  detalleVentaId: string;
  productoNombre: string;
  numeroLote: string;
  presentacion: string | null;
  cantidadDevuelta: number;
  precioUnitario: number;
  subtotal: number;
  // Enum name of the backend (Reingreso_Venta or Cuarentena_DIGEMID)
  destino: string;
}

export interface DevolucionConDetalle extends Devolucion {
  lineas: DevolucionLinea[];
}

export interface DevolucionExportFilters {
  fechaInicio?: string;
  fechaFin?: string;
  metodoReembolso?: MetodoPago;
  destino?: DestinoDevolucion;
  motivoSunatCatalogo?: string;
  numeroNotaCredito?: string;
  empleadoAutorizaId?: string;
  montoMin?: number;
  montoMax?: number;
}

export interface DevolucionFilter extends DevolucionExportFilters {
  pageNumber: number;
  pageSize: number;
}

export interface PaginatedList<T> {
  items: T[];
  pageNumber: number;
  totalPages: number;
  totalCount: number;
}
