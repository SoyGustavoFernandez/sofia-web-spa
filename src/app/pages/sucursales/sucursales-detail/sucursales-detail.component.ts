import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { MatDialog } from '@angular/material/dialog';
import { Observable, map } from 'rxjs';
import { MaterialModule } from '@shared/material.module';
import { PageHeaderComponent, BreadcrumbItem } from '@shared/components/page-header/page-header.component';
import { ConfirmDialogComponent, ConfirmDialogData } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { AutocompleteInputComponent } from '@shared/components/autocomplete-input/autocomplete-input.component';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { SucursalService } from '../services/sucursal.service';
import {
  SucursalDetail,
  EmpleadoItem,
  FORMATOS_IMPRESION,
  FORMATO_IMPRESION_DEFAULT,
  FormatoImpresion,
} from '../models/sucursal.model';
import { SUNAT_ERROR_KEYS } from '@shared/utils/sunat-error.util';
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { planError } from '@shared/utils/plan-error.util';
import { PermisoDirective } from '@shared/directives/permiso.directive';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

const SAVE_ERROR_KEYS: Record<string, string> = {
  'Sucursal.NumeroLicencia.Duplicado': 'sucursales.detail.duplicate-licencia',
  'Sucursal.Gerente.Duplicado': 'sucursales.detail.duplicate-gerente',
  ...SUNAT_ERROR_KEYS,
};

@Component({
  selector: 'app-sucursales-detail',
  standalone: true,
  templateUrl: './sucursales-detail.component.html',
  providers: [provideTranslocoScope('sucursales')],
  imports: [ConfirmarDirective, 
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    TranslocoModule,
    MaterialModule,
    PageHeaderComponent,
    AutocompleteInputComponent,
    PermisoDirective,
  ],
})
export class SucursalesDetailComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(SucursalService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly dialog = inject(MatDialog);

  readonly isNew = signal(false);
  readonly isEditMode = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly deleting = signal(false);

  private entityId: string | null = null;
  private snapshot: SucursalDetail | null = null;
  private gerenteId: string | null = null;

  readonly gerenteNombreInicial = signal<string>('');
  readonly formatosImpresion = FORMATOS_IMPRESION;

  readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    direccionFisica: ['', [Validators.required, Validators.maxLength(255)]],
    numeroLicencia: ['', [Validators.required, Validators.maxLength(50)]],
    codigoEstablecimiento: ['', [Validators.pattern(/^\d{4}$/)]],
    formatoImpresion: [FORMATO_IMPRESION_DEFAULT as FormatoImpresion],
  });

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.administracion' },
    { label: 'breadcrumbs.sucursales', route: '/sucursales' },
  ];

  readonly fetchEmpleados = (query: string): Observable<EmpleadoItem[]> =>
    this.service.searchEmpleados(query).pipe(map(r => r.items));

  readonly displayEmpleado = (e: EmpleadoItem): string => e.nombre_Completo;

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
        this.gerenteId = data.gerenteId;
        this.gerenteNombreInicial.set(data.gerenteNombre ?? '');
        this.form.patchValue({
          nombre: data.nombre,
          direccionFisica: data.direccionFisica,
          numeroLicencia: data.numeroLicencia,
          codigoEstablecimiento: data.codigoEstablecimiento ?? '',
          formatoImpresion: data.formatoImpresion ?? FORMATO_IMPRESION_DEFAULT,
        });
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notifier.showError(this.transloco.translate('sucursales.detail.load-error'));
      },
    });
  }

  enterEditMode(): void {
    this.isEditMode.set(true);
    this.form.enable();
  }

  cancelEdit(): void {
    if (this.isNew()) {
      this.router.navigate(['/sucursales']);
    } else {
      this.isEditMode.set(false);
      this.gerenteId = this.snapshot?.gerenteId ?? null;
      this.gerenteNombreInicial.set(this.snapshot?.gerenteNombre ?? '');
      this.form.patchValue({
        nombre: this.snapshot?.nombre ?? '',
        direccionFisica: this.snapshot?.direccionFisica ?? '',
        numeroLicencia: this.snapshot?.numeroLicencia ?? '',
        codigoEstablecimiento: this.snapshot?.codigoEstablecimiento ?? '',
        formatoImpresion: this.snapshot?.formatoImpresion ?? FORMATO_IMPRESION_DEFAULT,
      });
      this.form.disable();
    }
  }

  onGerenteSelected(emp: EmpleadoItem | null): void {
    this.gerenteId = emp?.id ?? null;
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const { nombre, direccionFisica, numeroLicencia, codigoEstablecimiento, formatoImpresion } = this.form.value;
    const body = {
      nombre: nombre!,
      direccionFisica: direccionFisica!,
      numeroLicencia: numeroLicencia!,
      gerenteId: this.gerenteId ?? undefined,
      codigoEstablecimiento: codigoEstablecimiento ?? '',
      formatoImpresion: formatoImpresion ?? FORMATO_IMPRESION_DEFAULT,
    };

    if (this.isNew()) {
      this.service.create(body).subscribe({
        next: () => {
          this.notifier.showSuccess(this.transloco.translate('sucursales.detail.save-success'));
          this.router.navigate(['/sucursales']);
        },
        error: (err: unknown) => {
          this.saving.set(false);
          const plan = planError(err);
          this.notifier.showError(
            plan
              ? this.transloco.translate(plan.key, plan.params)
              : this.transloco.translate(saveErrorKey(err, SAVE_ERROR_KEYS, 'sucursales.detail.save-error')),
          );
        },
      });
    } else {
      this.service.update(this.entityId!, { ...body, gerenteId: this.gerenteId }).subscribe({
        next: () => {
          this.notifier.showSuccess(this.transloco.translate('sucursales.detail.save-success'));
          this.saving.set(false);
          this.isEditMode.set(false);
          this.form.disable();
          this.load();
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.notifier.showError(this.transloco.translate(saveErrorKey(err, SAVE_ERROR_KEYS, 'sucursales.detail.save-error')));
        },
      });
    }
  }

  confirmDelete(): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: this.transloco.translate('sucursales.detail.delete-confirm-title'),
        message: this.transloco.translate('sucursales.detail.delete-confirm-message'),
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
        this.notifier.showSuccess(this.transloco.translate('sucursales.detail.delete-success'));
        this.router.navigate(['/sucursales']);
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        const key = err instanceof HttpErrorResponse && err.status === 409
          ? 'sucursales.detail.delete-in-use'
          : 'sucursales.detail.delete-error';
        this.notifier.showError(this.transloco.translate(key));
      },
    });
  }
}
