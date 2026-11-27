// Peruvian mobile numbers are 9 digits starting with 9; wa.me needs the country code and digits only
export function telefonoWhatsApp(
  contacto: string | null | undefined
): string | null {
  const digitos = (contacto ?? '').replace(/\D/g, '');
  if (/^9\d{8}$/.test(digitos)) return `51${digitos}`;
  return /^519\d{8}$/.test(digitos) ? digitos : null;
}
