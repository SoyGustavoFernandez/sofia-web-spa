import { LoteDisponibleVenta } from '../models/venta.model';
import { loteQueVenceAntes, porVencer } from './lote-vencimiento.util';

const lote = (id: string, fechaCaducidad: string, productoId = 'p1') => ({ id, productoId, fechaCaducidad }) as LoteDisponibleVenta;

describe('lote vencimiento', () => {
  const pronto = lote('a', '2027-02-01T00:00:00-05:00');
  const tarde = lote('b', '2028-02-01T00:00:00-05:00');

  it('points at the older lot only when a later one is chosen', () => {
    expect(loteQueVenceAntes([pronto, tarde], tarde)).toBe(pronto);
    expect(loteQueVenceAntes([pronto, tarde], pronto)).toBeNull();
  });

  it('ignores lots of other products', () => {
    expect(loteQueVenceAntes([lote('c', '2027-01-15T00:00:00-05:00', 'p2'), tarde], tarde)).toBeNull();
  });

  it('flags lots expiring within 90 days', () => {
    const hoy = new Date('2026-12-31T00:00:00-05:00');
    expect(porVencer(pronto, hoy)).toBeTrue();
    expect(porVencer(tarde, hoy)).toBeFalse();
  });
});
