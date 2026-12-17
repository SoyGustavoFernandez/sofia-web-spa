import { SearchPageState } from '@core/services/shared/search-state.service';
import { EstadoEmpresa } from '../empresa/models/empresa.model';
import { EstadoVenta } from '../pos/models/venta.model';
import { EstadoSesion } from '../sesiones-caja/models/sesion-caja.model';

// A search screen plus the saved state it restores and runs on load, so a card opens its own list already filtered
export interface DashboardLink {
  path: string;
  state: SearchPageState;
}

const PRIMERA_PAGINA = { pageIndex: 0, pageSize: 10 };

export function inicioDelDia(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

export function sumarDias(fecha: Date, dias: number): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias);
}

// Collected sales of today in the user's own branch
export function ventasDeHoyLink(hoy: Date): DashboardLink {
  return ventasLink({ fechaInicio: hoy, fechaFin: hoy, estado: EstadoVenta.Completada });
}

// Sales of today that were returned in full
export function ventasDevueltasDeHoyLink(hoy: Date): DashboardLink {
  return ventasLink({ fechaInicio: hoy, fechaFin: hoy, estado: EstadoVenta.Devuelta });
}

// Collected sales of today created by the given employee
export function misVentasDeHoyLink(hoy: Date, empleadoId: string, empleadoNombre: string): DashboardLink {
  return ventasLink({ fechaInicio: hoy, fechaFin: hoy, estado: EstadoVenta.Completada, empleadoNombre, _empleadoId: empleadoId });
}

// Parked sales of any day
export function ventasEnEsperaLink(): DashboardLink {
  return ventasLink({ estado: EstadoVenta.Pendiente });
}

export function sesionesAbiertasLink(): DashboardLink {
  return {
    path: '/sesiones-caja',
    state: { formValues: { estadoSesion: EstadoSesion.Abierta, fechaInicio: null, fechaFin: null }, ...PRIMERA_PAGINA },
  };
}

// Lots with stock whose expiry day is before today
export function lotesVencidosLink(hoy: Date): DashboardLink {
  return stockLink(null, sumarDias(hoy, -1));
}

// Lots with stock expiring between the two day offsets from today, both included
export function lotesPorVencerLink(hoy: Date, desdeDias: number, hastaDias: number): DashboardLink {
  return stockLink(sumarDias(hoy, desdeDias), sumarDias(hoy, hastaDias));
}

// Companies in the given state, or every company when no state is given (platform operator)
export function empresasLink(estado: EstadoEmpresa | null): DashboardLink {
  return {
    path: '/empresas',
    state: {
      formValues: { estado, nombre: '', fechaVencimientoDesde: null, fechaVencimientoHasta: null },
      ...PRIMERA_PAGINA,
    },
  };
}

export function inicioDelMes(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), 1);
}

// Days left until the given instant, counting a started day as a whole one and never less than 1
export function diasHasta(fecha: string, ahora: Date): number {
  return Math.max(1, Math.ceil((new Date(fecha).getTime() - ahora.getTime()) / 86_400_000));
}

function ventasLink(filtros: Record<string, unknown>): DashboardLink {
  return {
    path: '/pos',
    state: {
      formValues: { fechaInicio: null, fechaFin: null, estado: null, empleadoNombre: '', clienteNombre: '', ...filtros },
      ...PRIMERA_PAGINA,
    },
  };
}

function stockLink(caducidadDesde: Date | null, caducidadHasta: Date | null): DashboardLink {
  return {
    path: '/stock-por-sucursal',
    state: {
      formValues: {
        sucursalNombre: '',
        productoNombre: '',
        numeroLote: '',
        caducidadDesde,
        caducidadHasta,
        cantidadMin: null,
        cantidadMax: null,
        soloConStock: true,
      },
      ...PRIMERA_PAGINA,
    },
  };
}
