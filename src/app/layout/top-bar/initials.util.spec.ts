import { initials } from './initials.util';

describe('initials', () => {
  it('takes the first letter of the first two words', () => {
    expect(initials('ana maría pérez')).toBe('AM');
    expect(initials('Élida')).toBe('É');
  });

  it('is empty when there is no name to shorten', () => {
    expect(initials('—')).toBe('');
    expect(initials('  ')).toBe('');
  });
});
