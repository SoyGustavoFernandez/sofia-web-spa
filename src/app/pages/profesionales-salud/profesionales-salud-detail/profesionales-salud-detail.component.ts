import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { MatDialog } from '@angular/material/dialog';
import { MaterialModule } from '@shared/material.module';
import { PageHeaderComponent, BreadcrumbItem } from '@shared/components/page-header/page-header.component';
import { ConfirmDialogComponent, ConfirmDialogData } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { ProfesionalSaludService } from '../services/profesional-salud.service';
import { ProfesionalSaludDetail } from '../models/profesional-salud.model';
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { PermisoDirective } from '@shared/directives/permiso.directive';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

const SAVE_ERROR_KEYS: Record<string, string> = {
  'ProfesionalSalud.NumeroRegistro.Duplicado': 'profesionalesSalud.detail.duplicate-registro',
};

@Component({
  selector: 'app-profesionales-salud-detail',
  standalone: true,
  templateUrl: './profesionales-salud-detail.component.html',
  providers: [provideTranslocoScope('profesionalesSalud')],
  imports: [ConfirmarDirective, 
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    TranslocoModule,
    MaterialModule,
    PageHeaderComponent,
    PermisoDirective,
  ],
})
export class ProfesionalesSaludDetailComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(ProfesionalSaludService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly dialog = inject(MatDialog);

  readonly isNew = signal(false);
  readonly isEditMode = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly deleting = signal(false);

  private entityId: string | null = null;
  private snapshot: ProfesionalSaludDetail | null = null;

  readonly form = this.fb.group({
    numeroRegistro: ['', [Validators.required, Validators.maxLength(50)]],
    nombrePrescriptor: ['', [Validators.required, Validators.maxLength(150)]],
    direccionClinica: [null as string | null, [Validators.maxLength(255)]],
  });

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.pacientes-atencion' },
    { label: 'breadcrumbs.profesionales-salud', route: '/profesionales-salud' },
  ];

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.isNew.set(true);
      this.isEditMode.set(true);
    } else {
      this.entityId = id;
      this.form.disable();
      this.load();
    }
  }

  private load(): void {
    this.loading.set(true);
    this.service.getById(this.entityId!).subscribe({
      next: data => {
        this.snapshot = data;
        this.form.patchValue({
          numeroRegistro: data.numeroRegistro,
          nombrePrescriptor: data.nombrePrescriptor,
          direccionClinica: data.direccionClinica,
        });
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notifier.showError(this.transloco.translate('profesionalesSalud.detail.load-error'));
      },
    });
  }

  enterEditMode(): void {
    this.isEditMode.set(true);
    this.form.enable();
  }

  cancelEdit(): void {
    if (this.isNew()) {
      this.router.navigate(['/profesionales-salud']);
    } else {
      this.isEditMode.set(false);
      this.form.patchValue({
        numeroRegistro: this.snapshot?.numeroRegistro ?? '',
        nombrePrescriptor: this.snapshot?.nombrePrescriptor ?? '',
        direccionClinica: this.snapshot?.direccionClinica ?? null,
      });
      this.form.disable();
    }
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const { numeroRegistro, nombrePrescriptor, direccionClinica } = this.form.value;
    const body = {
      numeroRegistro: numeroRegistro!,
      nombrePrescriptor: nombrePrescriptor!,
      direccionClinica: direccionClinica ?? undefined,
    };
    if (this.isNew()) {
      this.service.create(body).subscribe({
        next: () => {
          this.notifier.showSuccess(this.transloco.translate('profesionalesSalud.detail.save-success'));
          this.router.navigate(['/profesionales-salud']);
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.notifier.showError(this.transloco.translate(saveErrorKey(err, SAVE_ERROR_KEYS, 'profesionalesSalud.detail.save-error')));
        },
      });
    } else {
      this.service.update(this.entityId!, body).subscribe({
        next: () => {
          this.notifier.showSuccess(this.transloco.translate('profesionalesSalud.detail.save-success'));
          this.saving.set(false);
          this.isEditMode.set(false);
          this.form.disable();
          this.load();
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.notifier.showError(this.transloco.translate(saveErrorKey(err, SAVE_ERROR_KEYS, 'profesionalesSalud.detail.save-error')));
        },
      });
    }
  }

  confirmDelete(): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: this.transloco.translate('profesionalesSalud.detail.delete-confirm-title'),
        message: this.transloco.translate('profesionalesSalud.detail.delete-confirm-message'),
      } as ConfirmDialogData,
      width: '400px',
    });
    ref.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) this.delete();
    });
  }

  private delete(): void {
    this.deleting.set(true);
    this.service.delete(this.entityId!).subscribe({
      next: () => {
        this.notifier.showSuccess(this.transloco.translate('profesionalesSalud.detail.delete-success'));
        this.router.navigate(['/profesionales-salud']);
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        const key = err instanceof HttpErrorResponse && err.status === 409
          ? 'profesionalesSalud.detail.delete-in-use'
          : 'profesionalesSalud.detail.delete-error';
        this.notifier.showError(this.transloco.translate(key));
      },
    });
  }
}
