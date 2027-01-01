import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { MatDialog } from '@angular/material/dialog';
import { MaterialModule } from '@shared/material.module';
import { PageHeaderComponent, BreadcrumbItem } from '@shared/components/page-header/page-header.component';
import { ConfirmDialogComponent, ConfirmDialogData } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { AseguradoraService } from '../services/aseguradora.service';
import { AseguradoraDetail } from '../models/aseguradora.model';
import { PermisoDirective } from '@shared/directives/permiso.directive';
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

const SAVE_ERROR_KEYS: Record<string, string> = {
  'Aseguradora.Codigo.Duplicado': 'aseguradoras.detail.duplicate-code',
};

@Component({
  selector: 'app-aseguradoras-detail',
  standalone: true,
  templateUrl: './aseguradoras-detail.component.html',
  providers: [provideTranslocoScope('aseguradoras')],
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
export class AseguradorasDetailComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(AseguradoraService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly dialog = inject(MatDialog);

  readonly isNew = signal(false);
  readonly isEditMode = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly deleting = signal(false);

  private entityId: string | null = null;
  private snapshot: AseguradoraDetail | null = null;

  readonly form = this.fb.group({
    nombreComercial: ['', [Validators.required, Validators.maxLength(150)]],
    codigoIdentificadorNacional: ['', [Validators.required, Validators.maxLength(50)]],
  });

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.catalogos' },
    { label: 'breadcrumbs.aseguradoras', route: '/aseguradoras' },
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
          nombreComercial: data.nombreComercial,
          codigoIdentificadorNacional: data.codigoIdentificadorNacional,
        });
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notifier.showError(this.transloco.translate('aseguradoras.detail.load-error'));
      },
    });
  }

  enterEditMode(): void {
    this.isEditMode.set(true);
    this.form.enable();
  }

  cancelEdit(): void {
    if (this.isNew()) {
      this.router.navigate(['/aseguradoras']);
    } else {
      this.isEditMode.set(false);
      this.form.patchValue({
        nombreComercial: this.snapshot?.nombreComercial ?? '',
        codigoIdentificadorNacional: this.snapshot?.codigoIdentificadorNacional ?? '',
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
    const { nombreComercial, codigoIdentificadorNacional } = this.form.value;
    if (this.isNew()) {
      this.service.create({
        nombreComercial: nombreComercial!,
        codigoIdentificadorNacional: codigoIdentificadorNacional!,
      }).subscribe({
        next: () => {
          this.notifier.showSuccess(this.transloco.translate('aseguradoras.detail.save-success'));
          this.router.navigate(['/aseguradoras']);
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.notifier.showError(this.transloco.translate(saveErrorKey(err, SAVE_ERROR_KEYS, 'aseguradoras.detail.save-error')));
        },
      });
    } else {
      // UpdateAseguradoraRequest includes id in the body
      this.service.update(this.entityId!, {
        id: this.entityId!,
        nombreComercial: nombreComercial!,
        codigoIdentificadorNacional: codigoIdentificadorNacional!,
      }).subscribe({
        next: () => {
          this.notifier.showSuccess(this.transloco.translate('aseguradoras.detail.save-success'));
          this.saving.set(false);
          this.isEditMode.set(false);
          this.form.disable();
          this.load();
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.notifier.showError(this.transloco.translate(saveErrorKey(err, SAVE_ERROR_KEYS, 'aseguradoras.detail.save-error')));
        },
      });
    }
  }

  confirmDelete(): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: this.transloco.translate('aseguradoras.detail.delete-confirm-title'),
        message: this.transloco.translate('aseguradoras.detail.delete-confirm-message'),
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
        this.notifier.showSuccess(this.transloco.translate('aseguradoras.detail.delete-success'));
        this.router.navigate(['/aseguradoras']);
      },
      error: () => {
        this.deleting.set(false);
        this.notifier.showError(this.transloco.translate('aseguradoras.detail.delete-error'));
      },
    });
  }
}
