import { FormControl } from '@angular/forms';
import { PASSWORD_MAX_LENGTH, PASSWORD_VALIDATORS, hasPasswordRuleError } from './password-rules.util';

function control(value: string): FormControl<string> {
  return new FormControl(value, { nonNullable: true, validators: PASSWORD_VALIDATORS });
}

describe('password rules', () => {
  it('accepts a password with length, both letter cases and a digit', () => {
    expect(control('Segura123').valid).toBeTrue();
  });

  it('leaves an empty value to the required rule', () => {
    const c = control('');
    expect(c.hasError('required')).toBeTrue();
    expect(c.hasError('lowercase')).toBeFalse();
    expect(hasPasswordRuleError(c)).toBeFalse();
  });

  [
    ['Aa1bcde', 'minlength'],
    ['SINMINUSCULA1', 'lowercase'],
    ['sinmayuscula1', 'uppercase'],
    ['SinDigitoAlguno', 'digit'],
    ['Aa1' + 'x'.repeat(PASSWORD_MAX_LENGTH - 2), 'maxlength'],
  ].forEach(([value, error]) => {
    it(`flags "${error}" for ${value.length > 20 ? 'a too long password' : value}`, () => {
      const c = control(value);
      expect(c.hasError(error)).toBeTrue();
      expect(hasPasswordRuleError(c)).toBeTrue();
    });
  });

  it('accepts exactly the maximum length', () => {
    expect(control('Aa1' + 'x'.repeat(PASSWORD_MAX_LENGTH - 3)).valid).toBeTrue();
  });

  it('hasPasswordRuleError tolerates a missing control', () => {
    expect(hasPasswordRuleError(null)).toBeFalse();
  });
});
