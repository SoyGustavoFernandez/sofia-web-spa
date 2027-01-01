import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { BreadcrumbItem, PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { MaterialModule } from '@shared/material.module';
import { fromDateOnly, toDateOnly } from '@shared/utils/date-only.util';
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { MedicamentoListItem } from '../../medicamentos/models/medicamento.model';
import { MedicamentoService } from '../../medicamentos/services/medicamento.service';
import { PresentacionVenta } from '../../presentaciones-venta/models/presentacion-venta.model';
import { PresentacionVentaService } from '../../presentaciones-venta/services/presentacion-venta.service';
import { ProveedorListItem } from '../../proveedores/models/proveedor.model';
import { ProveedorService } from '../../proveedores/services/proveedor.service';
import { SucursalPermitida } from '../../sucursales/models/sucursal.model';
import { SucursalService } from '../../sucursales/services/sucursal.service';
import { GuardarOrdenRequest, OrdenCompraLinea, ProveedorSugerido } from '../models/compra.model';
import { CompraService } from '../services/compra.service';
import { MatDialog } from '@angular/material/dialog';
import { pedirConfirmacion } from '@shared/utils/confirmar.util';

export type LineaForm = FormGroup<{
  productoId: FormControl<string>;
  producto: FormControl<string>;
  unidadBase: FormControl<string>;
  presentacionId: FormControl<string | null>;
  cantidad: FormControl<number | null>;
  costoUnitario: FormControl<number | null>;
}>;

@Component({
  selector: 'app-compras-form',
  standalone: true,
  templateUrl: './compras-form.component.html',
  styleUrl: './compras-form.component.scss',
  providers: [provideTranslocoScope('compras')],
  imports: [CommonModule, ReactiveFormsModule, RouterModule, TranslocoModule, MaterialModule, PageHeaderComponent],
})
export class ComprasFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(CompraService);
  private readonly proveedorService = inject(ProveedorService);
  private readonly sucursalService = inject(SucursalService);
  private readonly medicamentoService = inject(MedicamentoService);
  private readonly presentacionService = inject(PresentacionVentaService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  readonly saving = signal(false);
  readonly sucursales = signal<SucursalPermitida[]>([]);
  readonly proveedores = signal<ProveedorListItem[]>([]);
  readonly opciones = signal<MedicamentoListItem[]>([]);
  readonly presentaciones = signal<Record<string, PresentacionVenta[]>>({});
  readonly sugerencias = signal<Record<string, ProveedorSugerido[]>>({});

  readonly buscador = new FormControl<string | MedicamentoListItem>('', { nonNullable: true });
  readonly lineas = new FormArray<LineaForm>([]);
  readonly form = this.fb.group({
    sucursalId: ['', Validators.required],
    proveedorId: ['', Validators.required],
    fechaEntregaEsperada: [null as Date | null],
    notas: ['', Validators.maxLength(500)],
  });

  ordenId: string | null = null;

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.inventario' },
    { label: 'breadcrumbs.compras', route: '/compras' },
  ];

  ngOnInit(): void {
    this.ordenId = this.route.snapshot.paramMap.get('id');
    this.sucursalService.getPermitidas().subscribe({
      next: sucursales => {
        this.sucursales.set(sucursales);
        if (!this.ordenId && sucursales.length === 1) this.form.controls.sucursalId.setValue(sucursales[0].id);
      },
      error: () => this.error('compras.form.load-error'),
    });
    this.proveedorService.search({ pageNumber: 1, pageSize: 100 }).subscribe({
      next: page => this.proveedores.set(page.items),
      error: () => this.error('compras.form.load-error'),
    });
    this.buscador.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap(term => {
          if (typeof term !== 'string' || !term.trim()) return of([] as MedicamentoListItem[]);
          return this.medicamentoService.search({ nombreComercial: term.trim(), pageNumber: 1, pageSize: 20 }).pipe(
            map(result => result.items),
            catchError(() => of([] as MedicamentoListItem[])),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(items => this.opciones.set(items));
    if (this.ordenId) this.cargarOrden(this.ordenId);
  }

  agregar(producto: MedicamentoListItem): void {
    this.buscador.setValue('');
    this.opciones.set([]);
    if (this.lineas.controls.some(l => l.controls.productoId.value === producto.id)) {
      this.error('compras.form.producto-repetido');
      return;
    }
    this.lineas.push(this.crearLinea(producto.id, producto.nombreComercial, producto.unidadBaseNombre));
    this.cargarDatosProducto(producto.id);
  }

  quitar(index: number): void {
    const linea = this.lineas.at(index);
    pedirConfirmacion(this.dialog, this.transloco.translate('compras.confirmar.quitar-linea.titulo'), this.transloco.translate('compras.confirmar.quitar-linea.mensaje', { producto: linea.controls.producto.value })).subscribe(() => this.lineas.removeAt(this.lineas.controls.indexOf(linea)));
  }

  mejor(productoId: string): ProveedorSugerido | null {
    return this.sugerencias()[productoId]?.[0] ?? null;
  }

  usarProveedor(proveedorId: string): void {
    this.form.controls.proveedorId.setValue(proveedorId);
  }

  guardar(): void {
    if (this.form.invalid || this.lineas.invalid || this.lineas.length === 0) {
      this.form.markAllAsTouched();
      this.lineas.markAllAsTouched();
      if (this.lineas.length === 0) this.error('compras.form.sin-lineas');
      return;
    }
    const { sucursalId, proveedorId, fechaEntregaEsperada, notas } = this.form.getRawValue();
    const body = {
      sucursalId: sucursalId!,
      proveedorId: proveedorId!,
      fechaEntregaEsperada: toDateOnly(fechaEntregaEsperada) ?? null,
      notas: notas || null,
      lineas: this.lineas.controls.map(l => {
        const v = l.getRawValue();
        return { productoId: v.productoId, presentacionId: v.presentacionId, cantidad: v.cantidad!, costoUnitario: v.costoUnitario };
      }),
    };
    pedirConfirmacion(this.dialog, this.transloco.translate('compras.confirmar.guardar.titulo'), this.transloco.translate('compras.confirmar.guardar.mensaje')).subscribe(() => this.enviarOrden(body));
  }

  private enviarOrden(body: GuardarOrdenRequest): void {
    this.saving.set(true);
    const id = this.ordenId;
    const peticion = id ? this.service.update(id, body).pipe(map(() => id)) : this.service.create(body);
    peticion.subscribe({
      next: ordenId => {
        this.notifier.showSuccess(this.transloco.translate('compras.form.guardada'));
        this.router.navigate(['/compras', ordenId]);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.error(saveErrorKey(err, {}, 'compras.form.save-error'));
      },
    });
  }

  private cargarOrden(id: string): void {
    this.service.getById(id).subscribe({
      next: orden => {
        if (orden.estado !== 'Borrador') {
          this.router.navigate(['/compras', id]);
          return;
        }
        this.form.patchValue({
          sucursalId: orden.sucursalId,
          proveedorId: orden.proveedorId,
          fechaEntregaEsperada: fromDateOnly(orden.fechaEntregaEsperada),
          notas: orden.notas ?? '',
        });
        for (const linea of orden.lineas) this.cargarLinea(linea);
      },
      error: () => this.error('compras.form.load-error'),
    });
  }

  private cargarLinea(linea: OrdenCompraLinea): void {
    const unidadBase = linea.presentacionId ? '' : linea.unidadDescripcion;
    const grupo = this.crearLinea(linea.productoId, linea.productoNombre, unidadBase);
    grupo.patchValue({ presentacionId: linea.presentacionId, cantidad: linea.cantidad, costoUnitario: linea.costoUnitario });
    this.lineas.push(grupo);
    this.cargarDatosProducto(linea.productoId);
  }

  private crearLinea(productoId: string, producto: string, unidadBase: string): LineaForm {
    const grupo: LineaForm = new FormGroup({
      productoId: new FormControl(productoId, { nonNullable: true }),
      producto: new FormControl(producto, { nonNullable: true }),
      unidadBase: new FormControl(unidadBase, { nonNullable: true }),
      presentacionId: new FormControl<string | null>(null),
      cantidad: new FormControl<number | null>(1, [Validators.required, Validators.min(0.0001)]),
      costoUnitario: new FormControl<number | null>(null, Validators.min(0)),
    });
    // A cost typed for one unit means nothing for another, so the server proposes it again
    grupo.controls.presentacionId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => grupo.controls.costoUnitario.setValue(null));
    return grupo;
  }

  private cargarDatosProducto(productoId: string): void {
    this.presentacionService.search({ productoId, pageNumber: 1, pageSize: 50 }).subscribe({
      next: page => this.presentaciones.update(actual => ({ ...actual, [productoId]: page.items })),
      // Without PresentacionesVenta:Leer the order is still possible in base units
      error: () => undefined,
    });
    this.service.sugerencias([productoId]).subscribe({
      next: result => this.sugerencias.update(actual => ({ ...actual, [productoId]: result[0]?.proveedores ?? [] })),
      error: () => undefined,
    });
  }

  private error(key: string): void {
    this.notifier.showError(this.transloco.translate(key));
  }
}
