import { TipoComprobante } from '../../series-fiscales/models/serie-fiscal.model';
import { FormatoImpresion } from '../../sucursales/models/sucursal.model';

// Mirrors the backend EstadoEnvioSunat enum, which travels as a number
export enum EstadoEnvioSunat {
  Pendiente = 0,
  EnProceso = 1,
  Aceptado = 2,
  Observado = 3,
  Rechazado = 4,
  Fallido = 5,
  BajaEnCurso = 6,
  DadoDeBaja = 7,
}

export interface SunatAdvertencia {
  codigo: string;
  mensaje: string;
}

export interface SunatEstadoComprobante {
  comprobanteId: string;
  tipoComprobante: TipoComprobante | null;
  serie: string;
  numero: number;
  numeroCompleto: string;
  estadoComprobante: string;
  // Null until the comprobante enters the sending queue
  estadoEnvio: EstadoEnvioSunat | null;
  esBaja: boolean;
  ultimoCodigo: string | null;
  sunatCodigo: string | null;
  sunatMensaje: string | null;
  advertencias: SunatAdvertencia[];
  intentos: number;
  proximoIntentoUtc: string | null;
  enviadoUtc: string | null;
  aceptadoUtc: string | null;
  puedeReintentar: boolean;
  documentoDisponible: boolean;
}

export interface SunatEstadoVenta {
  ventaId: string;
  facturacionHabilitada: boolean;
  formatoImpresion: FormatoImpresion;
  comprobantes: SunatEstadoComprobante[];
}

export type SunatArchivo = 'xml' | 'cdr';
