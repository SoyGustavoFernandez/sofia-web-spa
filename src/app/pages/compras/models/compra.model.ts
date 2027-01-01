export type EstadoOrdenCompra =
  | 'Borrador'
  | 'Enviada'
  | 'RecibidaParcial'
  | 'Recibida'
  | 'CerradaConFaltantes'
  | 'Anulada';

export const ESTADOS_ORDEN: EstadoOrdenCompra[] = [
  'Borrador',
  'Enviada',
  'RecibidaParcial',
  'Recibida',
  'CerradaConFaltantes',
  'Anulada',
];

export interface OrdenCompraResumen {
  id: string;
  numero: string;
  sucursalId: string;
  sucursalNombre: string;
  proveedorId: string;
  proveedorNombre: string;
  estado: EstadoOrdenCompra;
  fecha: string;
  fechaEntregaEsperada: string | null;
  totalEsperado: number;
}

export interface OrdenCompraLinea {
  id: string;
  productoId: string;
  productoNombre: string;
  presentacionId: string | null;
  unidadDescripcion: string;
  factorUnidadBase: number;
  cantidad: number;
  cantidadRecibida: number;
  costoUnitario: number;
}

export interface RecepcionLinea {
  detalleId: string;
  productoNombre: string;
  numeroLote: string;
  fechaCaducidad: string;
  cantidad: number;
  costoUnitario: number;
}

export interface Recepcion {
  id: string;
  documento: string | null;
  fecha: string;
  lineas: RecepcionLinea[];
}

export interface OrdenCompra extends OrdenCompraResumen {
  fechaEnvio: string | null;
  fechaCierre: string | null;
  notas: string | null;
  lineas: OrdenCompraLinea[];
  recepciones: Recepcion[];
}

export interface GuardarOrdenRequest {
  sucursalId: string;
  proveedorId: string;
  fechaEntregaEsperada: string | null;
  notas: string | null;
  lineas: { productoId: string; presentacionId: string | null; cantidad: number; costoUnitario: number | null }[];
}

export interface RecibirOrdenRequest {
  documento: string | null;
  lineas: {
    detalleId: string;
    cantidad: number;
    numeroLote: string;
    fechaCaducidad: string;
    costoUnitario: number;
  }[];
}

export interface ProveedorSugerido {
  proveedorId: string;
  razonSocial: string;
  costoPorUnidadBase: number;
  cumplimiento: number | null;
}

export interface SugerenciaProducto {
  productoId: string;
  proveedores: ProveedorSugerido[];
}

export interface ProductoPorReponer {
  productoId: string;
  productoNombre: string;
  unidad: string;
  stock: number;
  minimo: number;
  vendido30Dias: number;
  pendiente: number;
  cantidadSugerida: number;
  presentacionId: string | null;
  presentacionDescripcion: string | null;
  factorUnidadBase: number;
  proveedorId: string | null;
  proveedorNombre: string | null;
  cumplimiento: number | null;
}

// Same order as the backend MotivoDevolucionProveedor enum
export const MOTIVOS_DEVOLUCION = ['Danado', 'PorVencer', 'Vencido', 'ErrorEnvio', 'Otro'];

export interface Devolvible {
  recepcionDetalleId: string;
  loteId: string;
  productoNombre: string;
  numeroLote: string;
  fechaCaducidad: string;
  recibido: number;
  devuelto: number;
  stock: number;
  disponible: number;
}

export interface DevolucionProveedor {
  id: string;
  fecha: string;
  motivo: string;
  notas: string | null;
  monto: number;
  saldoFavor: number;
  lineas: { productoNombre: string; numeroLote: string; cantidadBase: number }[];
}

export interface DevolucionesDeOrden {
  devolvibles: Devolvible[];
  devoluciones: DevolucionProveedor[];
}
