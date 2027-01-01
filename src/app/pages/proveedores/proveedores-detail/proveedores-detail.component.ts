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
import { ProveedorService } from '../services/proveedor.service';
import { PrecioProveedor, ProveedorDetail } from '../models/proveedor.model';
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { PermisoDirective } from '@shared/directives/permiso.directive';
import { PageEvent } from '@angular/material/paginator';
import { EditarPrecioDialogComponent } from '../editar-precio-dialog/editar-precio-dialog.component';
import { PrecioProveedorDialogComponent, PrecioProveedorDialogData } from '../precio-proveedor-dialog/precio-proveedor-dialog.component';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

const SAVE_ERROR_KEYS: Record<string, string> = {
  'Proveedor.TaxId.Duplicado': 'proveedores.detail.duplicate-tax-id',
  'Proveedor.RazonSocial.Duplicado': 'proveedores.detail.duplicate-razon-social',
};

@Component({
  selector: 'app-proveedores-detail',
  standalone: true,
  templateUrl: './proveedores-detail.component.html',
  providers: [provideTranslocoScope('proveedores')],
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
export class ProveedoresDetailComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(ProveedorService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly dialog = inject(MatDialog);

  readonly isNew = signal(false);
  readonly isEditMode = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly deleting = signal(false);

  readonly precios = signal<PrecioProveedor[]>([]);
  readonly preciosTotal = signal(0);
  readonly preciosPageIndex = signal(0);
  readonly preciosPageSize = signal(10);
  readonly loadingPrecios = signal(false);
  readonly preciosColumns = ['producto', 'costo', 'plazo', 'minimo', 'desde', 'hasta', 'acciones'];

  // Calculated by the server from closed purchase orders, so it is shown and never edited
  readonly cumplimiento = signal<number | null>(null);

  private entityId: string | null = null;
  private snapshot: ProveedorDetail | null = null;

  readonly form = this.fb.group({
    razonSocial: ['', [Validators.required, Validators.maxLength(200)]],
    taxId: ['', [Validators.required, Validators.pattern(/^\d{11}$/)]],
    terminosFinancieros: [null as string | null, [Validators.maxLength(100)]],
    calificacionEsg: [null as number | null, [Validators.min(0), Validators.max(100)]],
    diasCredito: [0 as number, [Validators.required, Validators.min(0), Validators.max(365), Validators.pattern(/^\d+$/)]],
  });

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.catalogos' },
    { label: 'breadcrumbs.proveedores', route: '/proveedores' },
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
      this.loadPrecios();
    }
  }

  private loadPrecios(): void {
    this.loadingPrecios.set(true);
    this.service.getPrecios(this.entityId!, this.preciosPageIndex() + 1, this.preciosPageSize()).subscribe({
      next: page => {
        this.precios.set(page.items);
        this.preciosTotal.set(page.totalCount);
        this.loadingPrecios.set(false);
      },
      error: () => {
        this.loadingPrecios.set(false);
        this.notifier.showError(this.transloco.translate('proveedores.precios.load-error'));
      },
    });
  }

  onPreciosPageChange(event: PageEvent): void {
    this.preciosPageIndex.set(event.pageIndex);
    this.preciosPageSize.set(event.pageSize);
    this.loadPrecios();
  }

  openRegistrarPrecio(): void {
    const ref = this.dialog.open(PrecioProveedorDialogComponent, {
      data: { proveedorId: this.entityId! } as PrecioProveedorDialogData,
      width: '520px',
    });
    ref.afterClosed().subscribe((registrado?: boolean) => {
      if (registrado) {
        this.preciosPageIndex.set(0);
        this.loadPrecios();
      }
    });
  }

  editarPrecio(precio: PrecioProveedor): void {
    this.dialog
      .open(EditarPrecioDialogComponent, { data: precio, width: '440px' })
      .afterClosed()
      .subscribe((actualizado?: boolean) => {
        if (actualizado) this.loadPrecios();
      });
  }

  private load(): void {
    this.loading.set(true);
    this.service.getById(this.entityId!).subscribe({
      next: data => {
        this.snapshot = data;
        this.cumplimiento.set(data.tieneHistorial ? data.tasaCumplimiento : null);
        this.form.patchValue({
          razonSocial: data.razonSocial,
          taxId: data.taxId,
          terminosFinancieros: data.terminosFinancieros,
          calificacionEsg: data.calificacionEsg,
          diasCredito: data.diasCredito ?? 0,
        });
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notifier.showError(this.transloco.translate('proveedores.detail.load-error'));
      },
    });
  }

  enterEditMode(): void {
    this.isEditMode.set(true);
    this.form.enable();
  }

  cancelEdit(): void {
    if (this.isNew()) {
      this.router.navigate(['/proveedores']);
    } else {
      this.isEditMode.set(false);
      this.form.patchValue({
        razonSocial: this.snapshot?.razonSocial ?? '',
        taxId: this.snapshot?.taxId ?? '',
        terminosFinancieros: this.snapshot?.terminosFinancieros ?? null,
        calificacionEsg: this.snapshot?.calificacionEsg ?? null,
        diasCredito: this.snapshot?.diasCredito ?? 0,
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
    const { razonSocial, taxId, terminosFinancieros, calificacionEsg, diasCredito } = this.form.value;
    if (this.isNew()) {
      this.service.create({
        razonSocial: razonSocial!,
        taxId: taxId!,
        terminosFinancieros: terminosFinancieros ?? undefined,
        calificacionEsg: calificacionEsg ?? undefined,
        diasCredito: diasCredito ?? 0,
      }).subscribe({
        next: () => {
          this.notifier.showSuccess(this.transloco.translate('proveedores.detail.save-success'));
          this.router.navigate(['/proveedores']);
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.notifier.showError(this.transloco.translate(saveErrorKey(err, SAVE_ERROR_KEYS, 'proveedores.detail.save-error')));
        },
      });
    } else {
      // UpdateProveedorRequest includes id in the body
      this.service.update(this.entityId!, {
        id: this.entityId!,
        razonSocial: razonSocial!,
        taxId: taxId!,
        terminosFinancieros: terminosFinancieros ?? undefined,
        calificacionEsg: calificacionEsg ?? undefined,
        diasCredito: diasCredito ?? 0,
      }).subscribe({
        next: () => {
          this.notifier.showSuccess(this.transloco.translate('proveedores.detail.save-success'));
          this.saving.set(false);
          this.isEditMode.set(false);
          this.form.disable();
          this.load();
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.notifier.showError(this.transloco.translate(saveErrorKey(err, SAVE_ERROR_KEYS, 'proveedores.detail.save-error')));
        },
      });
    }
  }

  confirmDelete(): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: this.transloco.translate('proveedores.detail.delete-confirm-title'),
        message: this.transloco.translate('proveedores.detail.delete-confirm-message'),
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
        this.notifier.showSuccess(this.transloco.translate('proveedores.detail.delete-success'));
        this.router.navigate(['/proveedores']);
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        const key = err instanceof HttpErrorResponse && err.status === 409
          ? 'proveedores.detail.delete-in-use'
          : 'proveedores.detail.delete-error';
        this.notifier.showError(this.transloco.translate(key));
      },
    });
  }
}
