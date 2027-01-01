// Same rule as the API: the charged unit price is rounded up to the cent, so a discount never passes what was asked
export function precioConDescuento(precioLista: number, porcentaje: number): number {
  const neto = precioLista * (1 - porcentaje / 100);
  // Rounded first so binary noise like 180.00000000000003 does not add a cent
  return Math.ceil(Math.round(neto * 1_000_000) / 10_000) / 100;
}

// A discount typed in soles becomes the equivalent percentage of the line, which survives quantity changes
export function porcentajeDeDescuento(valor: number, tipo: 'porcentaje' | 'soles', bruto: number): number {
  if (!(valor > 0) || !(bruto > 0)) return 0;
  const porcentaje = tipo === 'porcentaje' ? valor : (valor * 100) / bruto;
  return Math.round(porcentaje * 10_000) / 10_000;
}
