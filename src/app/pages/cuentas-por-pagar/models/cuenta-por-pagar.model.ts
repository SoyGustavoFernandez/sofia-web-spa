export type EstadoCuenta = 'Pendiente' | 'Vencida' | 'Pagada';

export interface CuentaPorPagar {
  id: string;
  proveedorId: string;
  proveedorNombre: string;
  ordenNumero: string;
  documento: string | null;
  monto: number;
  montoPagado: number;
  montoAcreditado: number;
  saldo: number;
  fechaEmision: string;
  fechaVencimiento: string;
  estado: EstadoCuenta;
}

export interface Pago {
  id: string;
  monto: number;
  fecha: string;
  metodo: string;
  referencia: string | null;
  anulado: boolean;
  deCaja: boolean;
}

export interface CuentaDetalle {
  cuenta: CuentaPorPagar;
  pagos: Pago[];
  efectivoCaja: number | null;
}

export interface ResumenPorPagar {
  saldo: number;
  vencido: number;
  proveedores: { proveedorId: string; proveedorNombre: string; saldo: number; vencido: number }[];
}

export interface RegistrarPagoRequest {
  monto: number;
  fecha: string;
  metodo: number;
  referencia: string | null;
  descontarDeCaja: boolean;
}

// Same order as the backend MetodoPago enum
export const METODOS_PAGO = ['Efectivo', 'YapePlin', 'Tarjeta', 'Transferencia'];
