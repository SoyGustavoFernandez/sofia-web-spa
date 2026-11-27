import { Injectable } from '@angular/core';
import { PacienteListItem } from '../../pacientes/models/paciente.model';
import { AtencionVenta } from '../models/atencion.model';

export interface AtencionPendiente {
  datos: AtencionVenta;
  servicioNombre: string;
  precio: number;
  paciente: PacienteListItem | null;
}

// Carries what was written down at attention time to the point of sale; it lives only in memory
@Injectable({ providedIn: 'root' })
export class AtencionPendienteService {
  private pendiente: AtencionPendiente | null = null;

  guardar(atencion: AtencionPendiente): void {
    this.pendiente = atencion;
  }

  tomar(): AtencionPendiente | null {
    const actual = this.pendiente;
    this.pendiente = null;
    return actual;
  }
}
