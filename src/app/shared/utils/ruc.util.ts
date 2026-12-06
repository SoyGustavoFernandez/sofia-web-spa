import { AbstractControl, ValidationErrors } from '@angular/forms';

const PESOS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

// SUNAT RUC: 11 digits whose last one is the modulus 11 check digit of the first ten
export function rucValido(ruc: string | null | undefined): boolean {
  if (!ruc || !/^\d{11}$/.test(ruc)) return false;
  const suma = PESOS.reduce(
    (total, peso, i) => total + peso * Number(ruc[i]),
    0
  );
  const digito = 11 - (suma % 11);
  const esperado = digito === 10 ? 0 : digito === 11 ? 1 : digito;
  return Number(ruc[10]) === esperado;
}

// Empty values are left to Validators.required
export function rucValidator(
  control: AbstractControl
): ValidationErrors | null {
  const ruc: unknown = control.value;
  if (typeof ruc !== 'string' || !ruc) return null;
  return rucValido(ruc) ? null : { ruc: true };
}
