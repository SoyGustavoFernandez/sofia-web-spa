import { porcentajeDeDescuento, precioConDescuento } from './descuento.util';

describe('descuento', () => {
  it('rounds the charged price up to the cent', () => {
    expect(precioConDescuento(2, 10)).toBe(1.8);
    expect(precioConDescuento(0.37, 10)).toBe(0.34);
    expect(precioConDescuento(2, 0)).toBe(2);
  });

  it('turns soles into a percentage of the line', () => {
    expect(porcentajeDeDescuento(1, 'soles', 20)).toBe(5);
    expect(porcentajeDeDescuento(7, 'porcentaje', 20)).toBe(7);
    expect(porcentajeDeDescuento(0, 'soles', 20)).toBe(0);
  });
});
