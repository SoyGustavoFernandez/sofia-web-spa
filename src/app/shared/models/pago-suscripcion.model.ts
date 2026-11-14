// Payment details of the platform owner; every field is null until the platform operator saves them
export interface ConfiguracionPago {
  whatsappNumero: string | null;
  yapeNumero: string | null;
  instrucciones: string | null;
  qrDataUrl: string | null;
}

export interface GuardarConfiguracionPagoRequest {
  whatsappNumero: string;
  yapeNumero: string | null;
  instrucciones: string | null;
  // Omitted to keep the QR already stored
  qr: File | null;
}

export const QR_MAX_BYTES = 1024 * 1024;
export const QR_ACCEPTED_TYPES: readonly string[] = ['image/png', 'image/jpeg'];
