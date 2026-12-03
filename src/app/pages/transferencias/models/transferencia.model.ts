export interface Opcion {
  id: string;
  nombre: string;
  cantidad: number | null;
  productoId?: string | null;
}
export interface CantidadPresentacion {
  productoId: string;
  // Null when the quantity is in the base unit of the product
  presentacionId: string | null;
  cantidad: number;
}
export interface LoteDespacho {
  loteId: string;
  cantidad: number;
}
export interface Solicitud {
  productoId: string;
  presentacionId: string | null;
  producto: string;
  presentacion: string;
  unidadesPorPresentacion: number;
  solicitada: number;
  aceptada: number;
}
export interface Detalle {
  loteId: string;
  numeroLote: string;
  cantidadEnviada: number;
  cantidadRecibida: number | null;
}
export const estados = [
  'Iniciada',
  'Aprobada',
  'En_Transito',
  'Recibida_Parcial',
  'Completada',
  'Cancelada',
  'Vencida',
  'Cerrada_Con_Diferencia',
] as const;
export interface Transferencia {
  transferenciaOriginalId: string | null;
  retornoId: string | null;
  estadoRetorno: string | null;
  id: string;
  sucursalOrigenId: string;
  sucursalOrigenNombre: string;
  sucursalDestinoId: string;
  sucursalDestinoNombre: string;
  estadoLogistico: (typeof estados)[number];
  sucursalIniciadoraId: string | null;
  venceEl: string | null;
  motivoCierre: string | null;
  solicitud: Solicitud[] | null;
  detalles: Detalle[];
}
export interface PaginaTransferencias {
  items: Transferencia[];
  totalCount: number;
}
export interface Disponibilidad {
  disponibleBase: number;
  unidadesPorPresentacion: number;
}
