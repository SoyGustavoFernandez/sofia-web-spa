import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { MaterialModule } from '@shared/material.module';
import { BreadcrumbItem, PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { ConfiguracionPago, QR_ACCEPTED_TYPES, QR_MAX_BYTES } from '@shared/models/pago-suscripcion.model';
import { PagoSuscripcionService } from '@shared/services/pago-suscripcion.service';
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { DatosTitularComponent } from '../datos-titular/datos-titular.component';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

// API rejections of this screen that have a specific message; the validator and the entity name the same rule differently
const SAVE_ERROR_KEYS: Record<string, string> = {
  'GuardarConfiguracionPagoCommand.WhatsappNumero': 'suscripcion.config.whatsappNumeroInvalido',
  'GuardarConfiguracionPagoCommand.YapeNumero': 'suscripcion.config.yapeNumeroInvalido',
  'GuardarConfiguracionPagoCommand.QrImagen': 'suscripcion.config.qrTamanoInvalido',
  'ConfiguracionPago.WhatsappNumero': 'suscripcion.config.whatsappNumeroInvalido',
  'ConfiguracionPago.YapeNumero': 'suscripcion.config.yapeNumeroInvalido',
  'ConfiguracionPago.Qr.Formato': 'suscripcion.config.qrFormatoInvalido',
  'ConfiguracionPago.Qr.Tamano': 'suscripcion.config.qrTamanoInvalido',
};

// Single record owned by the platform operator: what companies see when they must pay their subscription
@Component({
  selector: 'app-configuracion-pago',
  standalone: true,
  templateUrl: './configuracion-pago.component.html',
  styleUrl: './configuracion-pago.component.scss',
  providers: [provideTranslocoScope('suscripcion')],
  imports: [ConfirmarDirective, ReactiveFormsModule, TranslocoModule, MaterialModule, PageHeaderComponent, DatosTitularComponent],
})
export class ConfiguracionPagoComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(PagoSuscripcionService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);

  readonly acceptedTypes = QR_ACCEPTED_TYPES.join(',');

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly isEditMode = signal(false);
  readonly qrError = signal<string | null>(null);

  private readonly guardada = signal<ConfiguracionPago | null>(null);
  private readonly qrNuevo = signal<File | null>(null);
  private readonly qrNuevoUrl = signal<string | null>(null);

  // The image picked in this session wins over the published one until it is saved or discarded
  readonly qrVista = computed(() => this.qrNuevoUrl() ?? this.guardada()?.qrDataUrl ?? null);
  readonly qrPendiente = computed(() => this.qrNuevo() !== null);

  readonly form = this.fb.group({
    whatsappNumero: ['', [Validators.required, Validators.pattern(/^[0-9]{8,15}$/)]],
    yapeNumero: ['', [Validators.pattern(/^[0-9]{9}$/)]],
    instrucciones: ['', [Validators.maxLength(500)]],
  });

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.administracion' },
    { label: 'breadcrumbs.configuracion-pago', isActive: true },
  ];

  ngOnInit(): void {
    this.form.disable();
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.service.getConfiguracion().subscribe({
      next: configuracion => {
        this.guardada.set(configuracion);
        this.patchForm(configuracion);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notifier.showError(this.transloco.translate('suscripcion.config.loadError'));
      },
    });
  }

  private patchForm(configuracion: ConfiguracionPago | null): void {
    this.form.patchValue({
      whatsappNumero: configuracion?.whatsappNumero ?? '',
      yapeNumero: configuracion?.yapeNumero ?? '',
      instrucciones: configuracion?.instrucciones ?? '',
    });
  }

  enterEditMode(): void {
    this.isEditMode.set(true);
    this.form.enable();
  }

  cancelEdit(): void {
    this.isEditMode.set(false);
    this.descartarQr();
    this.patchForm(this.guardada());
    this.form.disable();
  }

  onQrSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    // Lets the same file be picked again after a rejection
    input.value = '';
    if (!file) return;

    if (!QR_ACCEPTED_TYPES.includes(file.type)) {
      this.qrError.set(this.transloco.translate('suscripcion.config.qrFormatoInvalido'));
      return;
    }
    if (file.size > QR_MAX_BYTES) {
      this.qrError.set(this.transloco.translate('suscripcion.config.qrTamanoInvalido'));
      return;
    }

    this.descartarQr();
    this.qrNuevo.set(file);
    this.qrNuevoUrl.set(URL.createObjectURL(file));
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const { whatsappNumero, yapeNumero, instrucciones } = this.form.getRawValue();
    this.service
      .guardarConfiguracion({
        whatsappNumero: whatsappNumero!,
        yapeNumero: yapeNumero?.trim() || null,
        instrucciones: instrucciones?.trim() || null,
        qr: this.qrNuevo(),
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.notifier.showSuccess(this.transloco.translate('suscripcion.config.saveSuccess'));
          this.isEditMode.set(false);
          this.descartarQr();
          this.form.disable();
          this.load();
        },
        error: (err: unknown) => {
          this.saving.set(false);
          const key = saveErrorKey(err, SAVE_ERROR_KEYS, 'suscripcion.config.saveError');
          this.notifier.showServerError(err, this.transloco.translate(key));
        },
      });
  }

  private descartarQr(): void {
    const url = this.qrNuevoUrl();
    if (url) URL.revokeObjectURL(url);
    this.qrNuevo.set(null);
    this.qrNuevoUrl.set(null);
    this.qrError.set(null);
  }
}
