import { Cita, EstadoCita } from './cita.model';

// How long a still pending appointment has been overdue, such as "5 min", "2 h 10 min" or "3 d"; null when it is not
export function tiempoDeAtraso(cita: Cita, ahora: number): string | null {
  const minutos = Math.floor(
    (ahora - new Date(cita.fechaHora).getTime()) / 60_000
  );
  if (cita.estado !== EstadoCita.Programada || minutos < 1) return null;
  if (minutos < 60) return `${minutos} min`;
  if (minutos < 24 * 60)
    return `${Math.floor(minutos / 60)} h ${minutos % 60} min`;
  return `${Math.floor(minutos / (24 * 60))} d`;
}
