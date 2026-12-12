import { AbstractControl, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';

// Same policy the API enforces when an account is created, registered, changed or reset
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

// Requires a lowercase letter, an uppercase letter and a digit; empty values are left to `required`
export const passwordComplexityValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value as string | null;
  if (!value) return null;
  const errors: ValidationErrors = {};
  if (!/[a-z]/.test(value)) errors['lowercase'] = true;
  if (!/[A-Z]/.test(value)) errors['uppercase'] = true;
  if (!/[0-9]/.test(value)) errors['digit'] = true;
  return Object.keys(errors).length ? errors : null;
};

export const PASSWORD_VALIDATORS: ValidatorFn[] = [
  Validators.required,
  Validators.minLength(PASSWORD_MIN_LENGTH),
  Validators.maxLength(PASSWORD_MAX_LENGTH),
  passwordComplexityValidator,
];

// True when any rule other than `required` fails, so one message can explain the whole policy
export function hasPasswordRuleError(control: AbstractControl | null): boolean {
  return !!control && (control.hasError('minlength') || control.hasError('maxlength')
    || control.hasError('lowercase') || control.hasError('uppercase') || control.hasError('digit'));
}
