// Electronic billing setup of one company; the API never returns the secrets themselves
export interface ConfiguracionSunat {
  empresaId: string;
  configurada: boolean;
  habilitado: boolean;
  desdeUtc: string | null;
  tieneApiKey: boolean;
  tieneWebhookSecret: boolean;
  integracionDisponible: boolean;
  rutaWebhook: string;
}

// A missing secret keeps the stored one
export interface GuardarConfiguracionSunatRequest {
  apiKey?: string;
  webhookSecret?: string;
  habilitado: boolean;
  desdeUtc: string;
}
