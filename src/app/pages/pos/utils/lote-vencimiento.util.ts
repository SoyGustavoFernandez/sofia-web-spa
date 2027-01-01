import { LoteDisponibleVenta } from '../models/venta.model';

export const DIAS_POR_VENCER = 90;

// The lot of the same product that expires before the chosen one and should leave the shelf first
export function loteQueVenceAntes(lotes: LoteDisponibleVenta[], elegido: LoteDisponibleVenta): LoteDisponibleVenta | null {
  if (elegido.sinControlStock) return null;
  const anteriores = lotes.filter(
    l => !l.sinControlStock && l.productoId === elegido.productoId && l.fechaCaducidad < elegido.fechaCaducidad,
  );
  return anteriores.sort((a, b) => a.fechaCaducidad.localeCompare(b.fechaCaducidad))[0] ?? null;
}

export function porVencer(lote: LoteDisponibleVenta, hoy: Date = new Date()): boolean {
  if (lote.sinControlStock) return false;
  return new Date(lote.fechaCaducidad).getTime() - hoy.getTime() <= DIAS_POR_VENCER * 24 * 60 * 60 * 1000;
}
