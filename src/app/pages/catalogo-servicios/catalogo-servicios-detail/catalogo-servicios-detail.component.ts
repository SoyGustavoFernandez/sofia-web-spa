import { Component, OnInit, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { Observable } from 'rxjs';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { ConfirmDialogComponent, ConfirmDialogData } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { BreadcrumbItem, PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { PermisoDirective } from '@shared/directives/permiso.directive';
import { MaterialModule } from '@shared/material.module';
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { SUNAT_ERROR_KEYS } from '@shared/utils/sunat-error.util';
import {
  AFECTACIONES_IGV,
  AfectacionIgv,
} from '@shared/models/afectacion-igv.model';
import { PRECIO_MAXIMO, ServicioCatalogo } from '../models/servicio-catalogo.model';
import { ServicioCatalogoService } from '../services/servicio-catalogo.service';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

const SAVE_ERROR_KEYS: Record<string, string> = {
  'ServicioCatalogo.Nombre.Duplicado': 'catalogoServicios.detail.duplicate-nombre',
  ...SUNAT_ERROR_KEYS,
};

const DELETE_ERROR_KEYS: Record<string, string> = {
  'ServicioCatalogo.EnUso': 'catalogoServicios.detail.en-uso',
  'ServicioCatalogo.NotFound': 'catalogoServicios.detail.not-found',
};

@Component({
  selector: 'app-catalogo-servicios-detail',
  standalone: true,
  templateUrl: './catalogo-servicios-detail.component.html',
  providers: [provideTranslocoScope('catalogo-servicios')],
  imports: [ConfirmarDirective, ReactiveFormsModule, RouterModule, TranslocoModule, MaterialModule, PageHeaderComponent, PermisoDirective],
})
export class CatalogoServiciosDetailComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(ServicioCatalogoService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly dialog = inject(MatDialog);

  readonly isNew = signal(false);
  readonly isEditMode = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);

  readonly afectaciones = AFECTACIONES_IGV;
  private entityId: string | null = null;
  private snapshot: ServicioCatalogo | null = null;

  readonly form = inject(FormBuilder).group({
    nombre: ['', [Validators.required, Validators.maxLength(150)]],
    precio: [null as number | null, [Validators.required, Validators.min(0.01), Validators.max(PRECIO_MAXIMO)]],
    aplicaMedicamento: [false],
    registraResultado: [false],
    afectacionIgv: [AfectacionIgv.Gravado as number],
  });

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.catalogos' },
    { label: 'breadcrumbs.catalogoServicios', route: '/catalogo-servicios' },
  ];

  ngOnInit(): void {
    this.entityId = this.route.snapshot.paramMap.get('id');
    if (!this.entityId) {
      this.isNew.set(true);
      this.isEditMode.set(true);
      return;
    }
    this.form.disable();
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.service.getById(this.entityId!).subscribe({
      next: data => {
        this.snapshot = data;
        this.form.patchValue(data);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notifier.showError(this.transloco.translate('catalogoServicios.detail.load-error'));
      },
    });
  }

  enterEditMode(): void {
    this.isEditMode.set(true);
    this.form.enable();
  }

  cancelEdit(): void {
    if (this.isNew()) {
      void this.router.navigate(['/catalogo-servicios']);
      return;
    }
    this.isEditMode.set(false);
    if (this.snapshot) this.form.patchValue(this.snapshot);
    this.form.disable();
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const { nombre, precio, aplicaMedicamento, registraResultado, afectacionIgv } = this.form.getRawValue();
    const body = {
      nombre: nombre!.trim(),
      precio: precio!,
      aplicaMedicamento: !!aplicaMedicamento,
      registraResultado: !!registraResultado,
      afectacionIgv: afectacionIgv ?? AfectacionIgv.Gravado,
    };
    const guardar: Observable<unknown> = this.isNew() ? this.service.create(body) : this.service.update(this.entityId!, body);
    guardar.subscribe({
      next: () => {
        this.notifier.showSuccess(this.transloco.translate('catalogoServicios.detail.save-success'));
        this.saving.set(false);
        if (this.isNew()) {
          void this.router.navigate(['/catalogo-servicios']);
          return;
        }
        this.isEditMode.set(false);
        this.form.disable();
        this.load();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.notifier.showError(this.transloco.translate(saveErrorKey(err, SAVE_ERROR_KEYS, 'catalogoServicios.detail.save-error')));
      },
    });
  }

  confirmDelete(): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: this.transloco.translate('catalogoServicios.detail.delete-confirm-title'),
        message: this.transloco.translate('catalogoServicios.detail.delete-confirm-message'),
      } as ConfirmDialogData,
      width: '400px',
    });
    ref.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) this.delete();
    });
  }

  private delete(): void {
    this.service.delete(this.entityId!).subscribe({
      next: () => {
        this.notifier.showSuccess(this.transloco.translate('catalogoServicios.detail.delete-success'));
        void this.router.navigate(['/catalogo-servicios']);
      },
      error: (err: unknown) =>
        this.notifier.showError(this.transloco.translate(saveErrorKey(err, DELETE_ERROR_KEYS, 'catalogoServicios.detail.delete-error'))),
    });
  }
}
