import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { Observable } from 'rxjs';
import { MaterialModule } from '@shared/material.module';
import { PageHeaderComponent, BreadcrumbItem } from '@shared/components/page-header/page-header.component';
import { ConfirmDialogComponent, ConfirmDialogData } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { AuthService } from '@core/auth/auth.service';
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { EmpresaService } from '../services/empresa.service';
import { ActivarSuscripcionRequest, EmpresaDto, EstadoEmpresa, PlanSuscripcion } from '../models/empresa.model';
import { PlanLimitesComponent } from './plan-limites/plan-limites.component';
import { PermisoDirective } from '@shared/directives/permiso.directive';
import {
  SuscripcionFechaDialogComponent,
  SuscripcionFechaDialogData,
  SuscripcionFechaResultado,
} from '../dialogs/suscripcion-fecha-dialog/suscripcion-fecha-dialog.component';
import { FacturacionSunatComponent } from './facturacion-sunat/facturacion-sunat.component';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

// Subscription rejections of the API that have a specific message
const SUSCRIPCION_ERROR_KEYS: Record<string, string> = {
  'Empresa.Suscripcion.NoEstaEnPrueba': 'empresa.suscripcion.errorNoEstaEnPrueba',
  'Empresa.Suscripcion.PropiaEmpresa': 'empresa.suscripcion.errorPropiaEmpresa',
  'Empresa.Suscripcion.FechaVencimiento': 'empresa.suscripcion.errorFecha',
  'ActivarSuscripcionEmpresaCommand.FechaVencimiento': 'empresa.suscripcion.errorFecha',
  'ExtenderPruebaEmpresaCommand.FechaVencimiento': 'empresa.suscripcion.errorFecha',
  'Auth.PlataformaAdminRequerido': 'errors.forbidden',
};

@Component({
  selector: 'app-empresa-detail',
  standalone: true,
  templateUrl: './empresa-detail.component.html',
  providers: [provideTranslocoScope('empresa')],
  imports: [ConfirmarDirective, 
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    TranslocoModule,
    MaterialModule,
    PageHeaderComponent,
    PermisoDirective,
    FacturacionSunatComponent,
    PlanLimitesComponent,
  ],
})
export class EmpresaDetailComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(EmpresaService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);

  readonly isEditMode = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly procesando = signal(false);

  // Empresa has no /nueva route - only edit of existing records
  readonly isNew = signal(false);

  entityId: string | null = null;
  readonly empresa = signal<EmpresaDto | null>(null);

  // Read-only display fields (not in form since they are not updatable); estadoDisplay holds the i18n key the template resolves
  readonly estadoDisplay = signal('');
  readonly estaVigenteDisplay = signal(false);
  readonly sucursalesCountDisplay = signal(0);
  readonly fechaInicioTrialDisplay = signal('');
  readonly fechaVencimientoDisplay = signal('');

  readonly EstadoEmpresa = EstadoEmpresa;

  // Name and RUC are edited by the company itself; the platform operator only manages subscriptions of the others
  readonly esPropia = computed(() => this.empresa()?.id === this.auth.empresaId());
  readonly esAdminPlataforma = this.auth.esAdminPlataforma;
  readonly enPrueba = computed(() => this.empresa()?.estado === EstadoEmpresa.TrialActivo);
  readonly puedeSuspender = computed(() => !this.esPropia() && this.empresa()?.estado !== EstadoEmpresa.Suspendido);
  readonly puedeCancelar = computed(() => !this.esPropia() && this.empresa()?.estado !== EstadoEmpresa.Cancelado);

  readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(150)]],
    ruc: [null as string | null, [Validators.maxLength(20)]],
    exigirRegistroReceta: [false],
  });

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.administracion' },
    { label: 'breadcrumbs.empresa', route: '/empresas' },
  ];

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.entityId = id;
      this.form.disable();
      this.load();
    }
  }

  load(): void {
    this.loading.set(true);
    this.service.getById(this.entityId!).subscribe({
      next: data => {
        this.empresa.set(data);
        this.form.patchValue({ nombre: data.nombre, ruc: data.ruc, exigirRegistroReceta: data.exigirRegistroReceta });
        this.estadoDisplay.set(`estado.${data.estado}`);
        this.estaVigenteDisplay.set(data.estaVigente);
        this.sucursalesCountDisplay.set(data.cantidadSucursales ?? 0);
        this.fechaInicioTrialDisplay.set(data.fechaInicioTrial);
        this.fechaVencimientoDisplay.set(data.fechaVencimiento);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notifier.showError(this.transloco.translate('empresa.detail.load-error'));
      },
    });
  }

  enterEditMode(): void {
    this.isEditMode.set(true);
    this.form.enable();
  }

  cancelEdit(): void {
    this.isEditMode.set(false);
    this.form.patchValue({ nombre: this.empresa()?.nombre ?? '', ruc: this.empresa()?.ruc ?? null, exigirRegistroReceta: this.empresa()?.exigirRegistroReceta ?? false });
    this.form.disable();
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const { nombre, ruc, exigirRegistroReceta } = this.form.value;
    this.service.update(this.entityId!, { nombre: nombre!, ruc: ruc ?? null, exigirRegistroReceta: exigirRegistroReceta ?? false }).subscribe({
      next: () => {
        this.saving.set(false);
        this.notifier.showSuccess(this.transloco.translate('empresa.detail.save-success'));
        this.isEditMode.set(false);
        this.form.disable();
        this.load();
      },
      error: () => {
        this.saving.set(false);
        this.notifier.showError(this.transloco.translate('empresa.detail.save-error'));
      },
    });
  }

  activarSuscripcion(): void {
    this.pedirFecha('activarTitulo', 'activarMensaje', datos =>
      this.ejecutar(this.service.activarSuscripcion(this.entityId!, datos as ActivarSuscripcionRequest), 'activarOk'),
      this.empresa()?.plan,
    );
  }

  extenderPrueba(): void {
    this.pedirFecha('extenderTitulo', 'extenderMensaje', fecha =>
      this.ejecutar(this.service.extenderPrueba(this.entityId!, fecha as string), 'extenderOk'),
    );
  }

  suspender(): void {
    this.confirmar('suspenderTitulo', 'suspenderMensaje', () =>
      this.ejecutar(this.service.suspender(this.entityId!), 'suspenderOk'),
    );
  }

  cancelar(): void {
    this.confirmar('cancelarTitulo', 'cancelarMensaje', () =>
      this.ejecutar(this.service.cancelar(this.entityId!), 'cancelarOk'),
    );
  }

  private pedirFecha(
    titleKey: string,
    messageKey: string,
    alElegir: (resultado: SuscripcionFechaResultado) => void,
    plan?: PlanSuscripcion,
  ): void {
    const empresa = this.empresa();
    if (!empresa) return;
    this.dialog
      .open<SuscripcionFechaDialogComponent, SuscripcionFechaDialogData, SuscripcionFechaResultado>(SuscripcionFechaDialogComponent, {
        width: '480px',
        data: { titleKey, messageKey, empresa: empresa.nombre, fechaVencimiento: empresa.fechaVencimiento, plan },
      })
      .afterClosed()
      .subscribe(resultado => {
        if (resultado) alElegir(resultado);
      });
  }

  private confirmar(titleKey: string, messageKey: string, alConfirmar: () => void): void {
    const empresa = this.empresa();
    if (!empresa) return;
    this.dialog
      .open(ConfirmDialogComponent, {
        width: '420px',
        data: {
          title: this.transloco.translate(`empresa.suscripcion.${titleKey}`),
          message: this.transloco.translate(`empresa.suscripcion.${messageKey}`, { empresa: empresa.nombre }),
        } as ConfirmDialogData,
      })
      .afterClosed()
      .subscribe((confirmed: boolean) => {
        if (confirmed) alConfirmar();
      });
  }

  private ejecutar(accion: Observable<void>, okKey: string): void {
    this.procesando.set(true);
    accion.subscribe({
      next: () => {
        this.procesando.set(false);
        this.notifier.showSuccess(this.transloco.translate(`empresa.suscripcion.${okKey}`));
        this.load();
      },
      error: (err: unknown) => {
        this.procesando.set(false);
        const key = saveErrorKey(err, SUSCRIPCION_ERROR_KEYS, 'empresa.suscripcion.error');
        this.notifier.showServerError(err, this.transloco.translate(key));
      },
    });
  }
}
