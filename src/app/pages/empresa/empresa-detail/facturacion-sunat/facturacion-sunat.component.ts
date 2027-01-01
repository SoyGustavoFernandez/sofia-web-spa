import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  TranslocoModule,
  TranslocoService,
  provideTranslocoScope,
} from '@jsverse/transloco';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { MaterialModule } from '@shared/material.module';
import { toLocalDayStartIso } from '@shared/utils/date-only.util';
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { SUNAT_ERROR_KEYS } from '@shared/utils/sunat-error.util';
import { ConfiguracionSunat } from '../../models/facturacion-sunat.model';
import { FacturacionSunatService } from '../../services/facturacion-sunat.service';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

// The API takes printable ASCII without spaces, up to 500 characters
const SECRETO = [
  Validators.maxLength(500),
  Validators.pattern(/^[\x21-\x7e]*$/),
];

@Component({
  selector: 'app-facturacion-sunat',
  standalone: true,
  templateUrl: './facturacion-sunat.component.html',
  providers: [provideTranslocoScope('empresa')],
  imports: [ConfirmarDirective, CommonModule, ReactiveFormsModule, TranslocoModule, MaterialModule],
})
export class FacturacionSunatComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(FacturacionSunatService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);

  readonly empresaId = input.required<string>();

  readonly config = signal<ConfiguracionSunat | null>(null);
  readonly cargando = signal(true);
  readonly errorCarga = signal(false);
  readonly editando = signal(false);
  readonly guardando = signal(false);

  readonly form = this.fb.group({
    habilitado: [false],
    desde: [null as Date | null, [Validators.required]],
    apiKey: ['', SECRETO],
    webhookSecret: ['', SECRETO],
  });

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.service.obtener(this.empresaId()).subscribe({
      next: config => {
        this.config.set(config);
        this.errorCarga.set(false);
        this.cargando.set(false);
        this.restaurar();
      },
      error: () => {
        this.errorCarga.set(true);
        this.cargando.set(false);
      },
    });
  }

  editar(): void {
    this.editando.set(true);
    this.form.enable();
  }

  cancelar(): void {
    this.restaurar();
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { habilitado, desde, apiKey, webhookSecret } =
      this.form.getRawValue();
    this.guardando.set(true);
    this.service
      .guardar(this.empresaId(), {
        habilitado: !!habilitado,
        desdeUtc: this.desdeIso(desde!),
        apiKey: apiKey || undefined,
        webhookSecret: webhookSecret || undefined,
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.notifier.showSuccess(
            this.transloco.translate('empresa.facturacion.guardado')
          );
          this.cargar();
        },
        error: (err: unknown) => {
          this.guardando.set(false);
          const key = saveErrorKey(
            err,
            SUNAT_ERROR_KEYS,
            'empresa.facturacion.errorGuardar'
          );
          this.notifier.showServerError(err, this.transloco.translate(key));
        },
      });
  }

  // An untouched start date keeps the stored instant, which may carry a time of day
  private desdeIso(desde: Date): string {
    const guardado = this.config()?.desdeUtc;
    return guardado && !this.form.controls.desde.dirty
      ? guardado
      : toLocalDayStartIso(desde)!;
  }

  // Back to the stored values in view mode; secrets are write only, so their fields start empty
  private restaurar(): void {
    const config = this.config();
    const apiKey = this.form.controls.apiKey;
    apiKey.setValidators(
      config?.tieneApiKey ? SECRETO : [Validators.required, ...SECRETO]
    );
    this.form.reset({
      habilitado: config?.habilitado ?? false,
      desde: config?.desdeUtc ? new Date(config.desdeUtc) : null,
      apiKey: '',
      webhookSecret: '',
    });
    apiKey.updateValueAndValidity();
    this.form.disable();
    this.editando.set(false);
  }
}
