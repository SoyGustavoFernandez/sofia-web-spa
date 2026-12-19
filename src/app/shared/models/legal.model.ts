export interface DatosTitular {
  razonSocial: string | null;
  ruc: string | null;
  domicilio: string | null;
  correo: string | null;
  telefono: string | null;
}

export interface GuardarDatosTitularRequest {
  razonSocial: string;
  ruc: string | null;
  domicilio: string;
  correo: string;
  telefono: string;
}

export interface EstadoTerminos {
  version: string;
  pendienteDeAceptar: boolean;
}
