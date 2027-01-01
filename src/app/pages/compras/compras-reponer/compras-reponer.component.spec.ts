import { ProductoPorReponer } from '../models/compra.model';
import { cantidadEnCompra } from './compras-reponer.component';

describe('cantidadEnCompra', () => {
  it('expresses the base quantity in the presentation of the order', () => {
    expect(cantidadEnCompra({ cantidadSugerida: 200, factorUnidadBase: 100 } as ProductoPorReponer)).toBe(2);
  });
});
