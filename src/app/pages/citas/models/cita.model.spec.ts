import { unirFechaHora } from './cita.model';

describe('unirFechaHora', () => {
  it('takes the day from the calendar and the time from the time picker', () => {
    const resultado = new Date(
      unirFechaHora(new Date(2026, 10, 27), new Date(2000, 0, 1, 17, 55))
    );

    expect(resultado).toEqual(new Date(2026, 10, 27, 17, 55));
  });
});
