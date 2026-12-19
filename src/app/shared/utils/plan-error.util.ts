import { HttpErrorResponse } from '@angular/common/http';

const PLAN_ERROR_KEYS: Record<string, string> = {
  'Plan.LimiteSucursales': 'errors.planSucursales',
  'Plan.LimiteUsuarios': 'errors.planUsuarios',
  'Plan.LimiteLecturasIa': 'errors.planLecturasIa',
};

export interface PlanError {
  key: string;
  params: { limite: string };
}

// Message and limit of a request the company's plan rejected, or undefined for any other error
export function planError(err: unknown): PlanError | undefined {
  if (!(err instanceof HttpErrorResponse)) return undefined;
  const code: unknown = err.error?.code;
  if (typeof code !== 'string' || !PLAN_ERROR_KEYS[code]) return undefined;
  return { key: PLAN_ERROR_KEYS[code], params: { limite: err.error.params?.limite ?? '' } };
}
