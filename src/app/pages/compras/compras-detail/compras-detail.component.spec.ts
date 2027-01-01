import { OrdenCompra, RecibirOrdenRequest } from '../models/compra.model';
import { preciosCambiados } from './compras-detail.component';

const orden = {
  lineas: [
    { id: 'caja', productoId: 'p1', factorUnidadBase: 100, costoUnitario: 30 },
    { id: 'suelta', productoId: 'p2', factorUnidadBase: 1, costoUnitario: 2 },
  ],
} as OrdenCompra;

const recepcion = (costoCaja: number, costoSuelta: number): RecibirOrdenRequest => ({
  documento: null,
  lineas: [
    { detalleId: 'caja', cantidad: 1, numeroLote: 'L1', fechaCaducidad: '2030-01-01', costoUnitario: costoCaja },
    { detalleId: 'suelta', cantidad: 1, numeroLote: 'L2', fechaCaducidad: '2030-01-01', costoUnitario: costoSuelta },
  ],
});

describe('preciosCambiados', () => {
  it('offers nothing when the invoice matches the order', () => {
    expect(preciosCambiados(orden, recepcion(30, 2))).toEqual([]);
  });

  it('expresses a changed cost per base unit', () => {
    expect(preciosCambiados(orden, recepcion(35, 2))).toEqual([{ productoId: 'p1', costoPorUnidadBase: 0.35 }]);
  });

  it('ignores a line received at no cost', () => {
    expect(preciosCambiados(orden, recepcion(30, 0))).toEqual([]);
  });
});
