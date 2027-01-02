import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { MaterialModule } from '@shared/material.module';
import { DatosTitular } from '@shared/models/legal.model';
import { LegalService } from '@shared/services/legal.service';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

// Single record owned by the platform operator, published in the legal pages
@Component({
  selector: 'app-datos-titular',
  standalone: true,
  imports: [ConfirmarDirective, ReactiveFormsModule, TranslocoModule, MaterialModule],
  providers: [provideTranslocoScope('legal')],
  templateUrl: './datos-titular.component.html',
  styleUrl: './datos-titular.component.scss',
})
export class DatosTitularComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(LegalService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);

  readonly saving = signal(false);
  readonly isEditMode = signal(false);
  private readonly guardados = signal<DatosTitular | null>(null);

  readonly form = this.fb.nonNullable.group({
    razonSocial: ['', [Validators.required, Validators.maxLength(200)]],
    ruc: ['', [Validators.pattern(/^\d{11}$/)]],
    domicilio: ['', [Validators.required, Validators.maxLength(300)]],
    correo: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    telefono: ['', [Validators.required, Validators.pattern(/^\d{8,15}$/)]],
  });

  ngOnInit(): void {
    this.form.disable();
    this.load();
  }

  private load(): void {
    this.service.getTitular().subscribe({
      next: datos => {
        this.guardados.set(datos);
        this.patchForm();
      },
      error: () => this.notifier.showError(this.transloco.translate('legal.titular.loadError')),
    });
  }

  private patchForm(): void {
    const datos = this.guardados();
    this.form.patchValue({
      razonSocial: datos?.razonSocial ?? '',
      ruc: datos?.ruc ?? '',
      domicilio: datos?.domicilio ?? '',
      correo: datos?.correo ?? '',
      telefono: datos?.telefono ?? '',
    });
  }

  enterEditMode(): void {
    this.isEditMode.set(true);
    this.form.enable();
  }

  cancelEdit(): void {
    this.isEditMode.set(false);
    this.patchForm();
    this.form.disable();
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.service
      .guardarTitular({ ...v, razonSocial: v.razonSocial.trim(), ruc: v.ruc.trim() || null })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.notifier.showSuccess(this.transloco.translate('legal.titular.saveSuccess'));
          this.isEditMode.set(false);
          this.form.disable();
          this.load();
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.notifier.showServerError(err, this.transloco.translate('legal.titular.saveError'));
        },
      });
  }
}
