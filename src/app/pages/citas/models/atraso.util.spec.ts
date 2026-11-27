import { tiempoDeAtraso } from './atraso.util';
import { Cita, EstadoCita } from './cita.model';

describe('tiempoDeAtraso', () => {
  const ahora = new Date(2026, 10, 27, 17, 29).getTime();
  const cita = (minutosAntes: number, estado = EstadoCita.Programada): Cita =>
    ({
      fechaHora: new Date(ahora - minutosAntes * 60_000).toISOString(),
      estado,
    }) as Cita;

  it('reports how long a pending appointment has been overdue', () => {
    expect(tiempoDeAtraso(cita(2), ahora)).toBe('2 min');
    expect(tiempoDeAtraso(cita(130), ahora)).toBe('2 h 10 min');
    expect(tiempoDeAtraso(cita(3 * 24 * 60), ahora)).toBe('3 d');
  });

  it('is empty for an appointment that has not passed or is already closed', () => {
    expect(tiempoDeAtraso(cita(-10), ahora)).toBeNull();
    expect(tiempoDeAtraso(cita(0), ahora)).toBeNull();
    expect(tiempoDeAtraso(cita(10, EstadoCita.Atendida), ahora)).toBeNull();
  });
});
