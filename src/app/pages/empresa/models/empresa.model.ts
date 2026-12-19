export enum EstadoEmpresa {
  TrialActivo = 0,
  Activo = 1,
  Suspendido = 2,
  Cancelado = 3,
}

export enum PlanSuscripcion {
  Botica = 1,
  Farmacia = 2,
  Cadena = 3,
  Corporativo = 4,
}

export interface LimitesPlan {
  sucursales: number;
  usuarios: number;
  lecturasIa: number;
}

// Company overrides of the plan limits; null uses the plan's default
export interface LimitesPropios {
  limiteSucursales: number | null;
  limiteUsuarios: number | null;
  limiteLecturasIa: number | null;
}

export interface ActivarSuscripcionRequest extends LimitesPropios {
  fechaVencimiento: string;
  plan: PlanSuscripcion;
}

export interface EmpresaDto extends LimitesPropios {
  plan: PlanSuscripcion;
  // Limits in force today
  limites: LimitesPlan;
  // What is used of each limit; only the single-company endpoint sends it
  consumo?: LimitesPlan | null;
  id: string;
  nombre: string;
  ruc: string | null;
  estado: EstadoEmpresa;
  fechaInicioTrial: string;
  fechaVencimiento: string;
  estaVigente: boolean;
  cantidadSucursales: number;
  exigirRegistroReceta: boolean;
}

export interface Empresa {
  id: string;
  nombre: string;
  ruc: string | null;
  estado: EstadoEmpresa;
  fechaVencimiento: string | null;
  estaVigente: boolean;
  cantidadSucursales: number;
}

export interface UpdateEmpresaRequest {
  nombre: string;
  ruc: string | null;
  exigirRegistroReceta: boolean;
}

export interface RegistrarEmpresaRequest {
  nombreEmpresa: string;
  ruc: string;
  adminNombres: string;
  adminApellidoPaterno: string;
  adminApellidoMaterno: string | null;
  adminEmail: string;
  direccionSede: string;
  usuario: string;
  password: string;
  aceptaTerminos: boolean;
  plan?: string;
}

export interface RegistrarEmpresaResponse {
  token: string;
}

export interface EmpresaExportRequest {
  headers: string[];
  yesLabel: string;
  noLabel: string;
  nombre?: string;
  estado?: EstadoEmpresa;
  fechaVencimientoDesde?: string;
  fechaVencimientoHasta?: string;
}

export interface SearchEmpresaParams {
  nombre?: string;
  estado?: EstadoEmpresa;
  fechaVencimientoDesde?: string;
  fechaVencimientoHasta?: string;
  pageNumber: number;
  pageSize: number;
}

export interface PaginatedList<T> {
  items: T[];
  pageNumber: number;
  totalPages: number;
  totalCount: number;
}
