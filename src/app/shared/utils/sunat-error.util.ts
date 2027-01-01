import { HttpErrorResponse } from '@angular/common/http';

// Electronic billing codes of the API with their root translation key
export const SUNAT_ERROR_KEYS: Record<string, string> = {
  'Venta.Boleta.ClienteRequerido': 'sunatErrors.boletaClienteRequerido',
  'Venta.ClienteFactura.Requerido': 'sunatErrors.clienteFacturaRequerido',
  'CreateVentaCommand.ClienteFactura.Requerido':
    'sunatErrors.clienteFacturaRequerido',
  'CompletarVentaCommand.ClienteFactura.Requerido':
    'sunatErrors.clienteFacturaRequerido',
  'Venta.SerieFactura.NoConfigurada': 'sunatErrors.serieFacturaNoConfigurada',
  'Venta.TipoComprobante.NoPermitido': 'sunatErrors.tipoComprobanteNoPermitido',
  'CreateVentaCommand.TipoComprobante':
    'sunatErrors.tipoComprobanteNoPermitido',
  'CompletarVentaCommand.TipoComprobante':
    'sunatErrors.tipoComprobanteNoPermitido',
  'CreateVentaCommand.ClienteFactura.SoloFactura':
    'sunatErrors.clienteSoloFactura',
  'CompletarVentaCommand.ClienteFactura.SoloFactura':
    'sunatErrors.clienteSoloFactura',
  'CreateVentaCommand.ClienteFactura.Ruc': 'sunatErrors.rucInvalido',
  'CompletarVentaCommand.ClienteFactura.Ruc': 'sunatErrors.rucInvalido',
  'CreateVentaCommand.ClienteFactura.RazonSocial':
    'sunatErrors.razonSocialInvalida',
  'CompletarVentaCommand.ClienteFactura.RazonSocial':
    'sunatErrors.razonSocialInvalida',
  'CreateVentaCommand.ClienteFactura.Direccion':
    'sunatErrors.direccionInvalida',
  'CompletarVentaCommand.ClienteFactura.Direccion':
    'sunatErrors.direccionInvalida',
  'Devolucion.SerieNotaCredito.LetraNoCoincide': 'sunatErrors.letraNotaCredito',
  'ProcesarDevolucionCommand.MotivoSunatCatalogo':
    'sunatErrors.motivoNotaCredito',
  'Sucursal.CodigoEstablecimiento.Invalido':
    'sunatErrors.codigoEstablecimiento',
  'CreateSucursalCommand.CodigoEstablecimiento':
    'sunatErrors.codigoEstablecimiento',
  'UpdateSucursalCommand.CodigoEstablecimiento':
    'sunatErrors.codigoEstablecimiento',
  'Sucursal.FormatoImpresion.Invalido': 'sunatErrors.formatoImpresion',
  'CreateSucursalCommand.FormatoImpresion': 'sunatErrors.formatoImpresion',
  'UpdateSucursalCommand.FormatoImpresion': 'sunatErrors.formatoImpresion',
  'SunatArchivo.Formato.Invalido': 'sunatErrors.formatoImpresion',
  'Medicamento.AfectacionIgv.Invalida': 'sunatErrors.afectacionIgv',
  'ServicioCatalogo.AfectacionIgv.Invalida': 'sunatErrors.afectacionIgv',
  'CreateMedicamentoCommand.AfectacionIgv': 'sunatErrors.afectacionIgv',
  'UpdateMedicamentoCommand.AfectacionIgv': 'sunatErrors.afectacionIgv',
  'CreateServicioCatalogoCommand.AfectacionIgv': 'sunatErrors.afectacionIgv',
  'UpdateServicioCatalogoCommand.AfectacionIgv': 'sunatErrors.afectacionIgv',
  'SunatComprobante.NotFound': 'sunatErrors.comprobanteNoEncontrado',
  'Venta.NotFound': 'sunatErrors.ventaNoEncontrada',
  'SunatComprobante.Forbidden': 'sunatErrors.otraSucursal',
  'Venta.Forbidden': 'sunatErrors.otraSucursal',
  'SunatEnvio.NotFound': 'sunatErrors.envioNoEncontrado',
  'SunatEnvio.Reintento.NoPermitido': 'sunatErrors.reintentoNoPermitido',
  'SunatEnvio.Identidad.Cambiada': 'sunatErrors.identidadCambiada',
  'SunatEnvio.Peticion.Invalida': 'sunatErrors.peticionInvalida',
  'SunatComprobante.Reemision.NoPermitida': 'sunatErrors.reemisionNoPermitida',
  'SunatComprobante.Reemision.YaReemitido': 'sunatErrors.yaReemitido',
  'SunatComprobante.Cliente.Invalido': 'sunatErrors.clienteInvalido',
  'SunatComprobante.Serie.NoActiva': 'sunatErrors.serieNoActiva',
  'SunatEnvio.NotaAnulacion.NoPermitida':
    'sunatErrors.notaAnulacionNoPermitida',
  'Void.Document.DeadlineExceeded': 'sunatErrors.bajaFueraDePlazo',
  'Document.Affected.NotAccepted': 'sunatErrors.notaOrigenNoAceptado',
  'Sunat.Total.NoCuadra': 'sunatErrors.totalNoCuadra',
  'Sunat.Linea.PrecioInvalido': 'sunatErrors.precioInvalido',
  'Sunat.Lineas.Vacias': 'sunatErrors.lineasVacias',
  'Sunat.Lineas.Demasiadas': 'sunatErrors.lineasDemasiadas',
  'Sunat.Producto.NoEncontrado': 'sunatErrors.productoNoEncontrado',
  'Sunat.Venta.NoEncontrada': 'sunatErrors.origenVentaNoEncontrada',
  'Sunat.Serie.NoEncontrada': 'sunatErrors.serieNoEncontrada',
  'Sunat.TipoComprobante.NoSoportado': 'sunatErrors.tipoNoSoportado',
  'Sunat.Devolucion.NoEncontrada': 'sunatErrors.devolucionNoEncontrada',
  'Sunat.NotaCredito.OrigenNoEncontrado': 'sunatErrors.notaOrigenNoEncontrado',
  'Sunat.NotaCredito.OrigenNoEnviado': 'sunatErrors.notaOrigenNoEnviado',
  'SunatArchivo.NoDisponible': 'sunatErrors.archivoNoDisponible',
  'SunatFacturacion.NoConfigurada': 'sunatErrors.facturacionNoConfigurada',
  'SunatFacturacion.NoDisponible': 'sunatErrors.facturacionNoDisponible',
  'SunatConfiguracion.ApiKey.Requerida': 'sunatErrors.apiKeyRequerida',
  'GuardarConfiguracionSunatCommand.ApiKey.Invalida':
    'sunatErrors.apiKeyInvalida',
  'GuardarConfiguracionSunatCommand.WebhookSecret.Invalido':
    'sunatErrors.webhookSecretInvalido',
  'GuardarConfiguracionSunatCommand.DesdeUtc': 'sunatErrors.desdeUtcRequerido',
  'SunatWebhook.Firma.Invalida': 'sunatErrors.webhookFirma',
  'SunatWebhook.Cuerpo.Invalido': 'sunatErrors.webhookCuerpo',
  'Sunat.Api.Timeout': 'sunatErrors.apiTimeout',
  'Sunat.Api.SinConexion': 'sunatErrors.apiSinConexion',
  'Sunat.Api.RespuestaInvalida': 'sunatErrors.apiRespuestaInvalida',
  'Sunat.Baja.Solicitada': 'sunatErrors.bajaSolicitada',
  'Sunat.Baja.Rechazada': 'sunatErrors.bajaRechazada',
  'Sunat.Baja.SinDocumento': 'sunatErrors.bajaSinDocumento',
  'Sunat.Baja.EstadoInesperado': 'sunatErrors.bajaEstadoInesperado',
};

const ESTADO_BAJA_PREFIX = 'Sunat.Baja.EstadoInesperado.';

// Translation key of a billing code, null for codes forwarded by the billing API itself
export function sunatErrorKey(code: string | null | undefined): string | null {
  if (!code) return null;
  if (code.startsWith(ESTADO_BAJA_PREFIX)) {
    return SUNAT_ERROR_KEYS['Sunat.Baja.EstadoInesperado'];
  }
  return SUNAT_ERROR_KEYS[code] ?? null;
}

// Code of a failed request, also when it asked for a file and the problem details arrive inside a Blob
export async function problemCode(err: unknown): Promise<string | null> {
  if (!(err instanceof HttpErrorResponse)) return null;
  let body: unknown = err.error;
  if (body instanceof Blob) {
    try {
      body = JSON.parse(await body.text());
    } catch {
      return null;
    }
  }
  const code = (body as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : null;
}
