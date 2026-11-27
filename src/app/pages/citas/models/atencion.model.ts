// Mirrors the backend OrigenMedicamento enum
export enum OrigenMedicamento {
  CompradoAhora = 0,
  CompradoAntes = 1,
  TraidoPorPaciente = 2,
}

export const ORIGENES_MEDICAMENTO: readonly OrigenMedicamento[] = [
  OrigenMedicamento.CompradoAhora,
  OrigenMedicamento.CompradoAntes,
  OrigenMedicamento.TraidoPorPaciente,
];

export interface AtencionVenta {
  servicioId: string;
  citaId?: string;
  origen?: OrigenMedicamento;
  loteId?: string;
  medicamentoTraido?: string;
  dosis?: string;
  resultado?: string;
  ventaPreviaId?: string;
}

export interface CompraPaciente {
  ventaId: string;
  fechaHora: string;
  loteId: string;
  productoNombre: string;
  numeroLote: string;
}
