import { FormControl } from '@angular/forms';
import { rucValidator, rucValido } from './ruc.util';

describe('rucValido', () => {
  it('accepts RUCs with a correct check digit', () => {
    expect(rucValido('20100070970')).toBeTrue();
    expect(rucValido('20131312955')).toBeTrue();
  });

  it('rejects a wrong check digit, length or characters', () => {
    expect(rucValido('20100070971')).toBeFalse();
    expect(rucValido('2010007097')).toBeFalse();
    expect(rucValido('2010007097A')).toBeFalse();
    expect(rucValido(null)).toBeFalse();
  });

  it('leaves empty controls to the required validator', () => {
    expect(rucValidator(new FormControl(''))).toBeNull();
    expect(rucValidator(new FormControl('123'))).toEqual({ ruc: true });
  });
});
