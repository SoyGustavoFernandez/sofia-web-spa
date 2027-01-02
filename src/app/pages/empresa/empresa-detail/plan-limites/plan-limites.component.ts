import { Component, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { Observable } from 'rxjs';
import { MaterialModule } from '@shared/material.module';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { LECTURA_RECETAS_IA } from '@core/config/lectura-recetas-ia.token';
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { EmpresaService } from '../../services/empresa.service';
import { EmpresaDto, EstadoEmpresa } from '../../models/empresa.model';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

const ERROR_KEYS: Record<string, string> = {
  'Empresa.Plan.LimitesRequeridos': 'empresa.suscripcion.errorLimitesRequeridos',
  'Auth.PlataformaAdminRequerido': 'errors.forbidden',
};

@Component({
  selector: 'app-plan-limites',
  standalone: true,
  templateUrl: './plan-limites.component.html',
  styleUrl: './plan-limites.component.scss',
  providers: [provideTranslocoScope('empresa')],
  imports: [ConfirmarDirective, ReactiveFormsModule, TranslocoModule, MaterialModule],
})
export class PlanLimitesComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(EmpresaService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);

  readonly lecturaIaDisponible = inject(LECTURA_RECETAS_IA);
  readonly empresa = input.required<EmpresaDto>();
  readonly editable = input(false);
  readonly cambiado = output<void>();
  readonly procesando = signal(false);
  readonly estadoPrueba = EstadoEmpresa.TrialActivo;
  readonly indicadores = ([
    { clave: 'sucursales', icono: 'store', etiqueta: 'sucursales' },
    { clave: 'usuarios', icono: 'group', etiqueta: 'usuarios' },
    { clave: 'lecturasIa', icono: 'document_scanner', etiqueta: 'lecturasPorPeriodo' },
  ] as const).filter(i => this.lecturaIaDisponible || i.clave !== 'lecturasIa');

  readonly form = this.fb.group({
    limiteSucursales: [null as number | null, [Validators.min(1)]],
    limiteUsuarios: [null as number | null, [Validators.min(1)]],
    limiteLecturasIa: [null as number | null, [Validators.min(0)]],
  });
  readonly paquetes = this.fb.nonNullable.control(1, [Validators.required, Validators.min(1), Validators.max(100)]);

  constructor() {
    effect(() => {
      const { limiteSucursales, limiteUsuarios, limiteLecturasIa } = this.empresa();
      this.form.reset({ limiteSucursales, limiteUsuarios, limiteLecturasIa });
    });
  }

  porcentaje(usado: number, maximo: number): number {
    return maximo > 0 ? Math.min(100, (usado / maximo) * 100) : 100;
  }

  guardarLimites(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.ejecutar(this.service.ajustarLimites(this.empresa().id, this.form.getRawValue()), 'limitesOk');
  }

  agregarLecturas(): void {
    if (this.paquetes.invalid) {
      this.paquetes.markAsTouched();
      return;
    }
    this.ejecutar(this.service.agregarLecturasIa(this.empresa().id, this.paquetes.value), 'lecturasOk');
  }

  private ejecutar(accion: Observable<void>, okKey: string): void {
    this.procesando.set(true);
    accion.subscribe({
      next: () => {
        this.procesando.set(false);
        this.notifier.showSuccess(this.transloco.translate(`empresa.suscripcion.${okKey}`));
        this.cambiado.emit();
      },
      error: (err: unknown) => {
        this.procesando.set(false);
        const key = saveErrorKey(err, ERROR_KEYS, 'empresa.suscripcion.error');
        this.notifier.showServerError(err, this.transloco.translate(key));
      },
    });
  }
}
