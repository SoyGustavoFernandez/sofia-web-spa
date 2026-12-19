import { HttpErrorResponse } from '@angular/common/http';
import { planError } from './plan-error.util';

function rechazo(code: string, limite?: string): HttpErrorResponse {
  return new HttpErrorResponse({ status: 409, error: { code, params: limite ? { limite } : undefined } });
}

describe('planError', () => {
  const casos = [
    ['Plan.LimiteSucursales', 'errors.planSucursales'],
    ['Plan.LimiteUsuarios', 'errors.planUsuarios'],
    ['Plan.LimiteLecturasIa', 'errors.planLecturasIa'],
  ];

  for (const [code, key] of casos) {
    it(`maps ${code} with its limit`, () => {
      expect(planError(rechazo(code, '3'))).toEqual({ key, params: { limite: '3' } });
    });
  }

  it('ignores any other error', () => {
    expect(planError(rechazo('Db.Duplicado'))).toBeUndefined();
    expect(planError(new Error('x'))).toBeUndefined();
  });
});
