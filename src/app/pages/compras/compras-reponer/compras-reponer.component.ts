import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { TranslocoModule, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { BreadcrumbItem, PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { PermisoDirective } from '@shared/directives/permiso.directive';
import { MaterialModule } from '@shared/material.module';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { MedicamentoListItem } from '../../medicamentos/models/medicamento.model';
import { MedicamentoService } from '../../medicamentos/services/medicamento.service';
import { SucursalPermitida } from '../../sucursales/models/sucursal.model';
import { SucursalService } from '../../sucursales/services/sucursal.service';
import { ProductoPorReponer } from '../models/compra.model';
import { CompraService } from '../services/compra.service';

// The suggested quantity in the unit the order will use
export function cantidadEnCompra(fila: ProductoPorReponer): number {
  return fila.cantidadSugerida / fila.factorUnidadBase;
}

@Component({
  selector: 'app-compras-reponer',
  standalone: true,
  templateUrl: './compras-reponer.component.html',
  styleUrl: './compras-reponer.component.scss',
  providers: [provideTranslocoScope('compras')],
  imports: [CommonModule, ReactiveFormsModule, RouterModule, TranslocoModule, MaterialModule, PageHeaderComponent, PermisoDirective],
})
export class ComprasReponerComponent implements OnInit {
  private readonly service = inject(CompraService);
  private readonly sucursalService = inject(SucursalService);
  private readonly medicamentoService = inject(MedicamentoService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly destroyRef = inject(DestroyRef);

  readonly sucursales = signal<SucursalPermitida[]>([]);
  readonly sucursalId = signal('');
  readonly items = signal<ProductoPorReponer[]>([]);
  readonly marcados = signal<ReadonlySet<string>>(new Set());
  readonly loading = signal(false);
  readonly generando = signal(false);
  readonly opciones = signal<MedicamentoListItem[]>([]);
  readonly puedeEditarMinimo = this.auth.hasPermission('Inventarios', 'Actualizar');
  readonly columnas = ['marcar', 'producto', 'stock', 'minimo', 'vendido', 'pendiente', 'sugerido', 'proveedor'];
  readonly enCompra = cantidadEnCompra;

  readonly buscador = new FormControl<string | MedicamentoListItem>('', { nonNullable: true });
  readonly minimoNuevo = new FormControl<number | null>(null, [Validators.required, Validators.min(0)]);

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.inventario' },
    { label: 'breadcrumbs.compras', route: '/compras' },
  ];

  ngOnInit(): void {
    this.sucursalService.getPermitidas().subscribe({
      next: sucursales => {
        this.sucursales.set(sucursales);
        if (sucursales.length) this.elegirSucursal(sucursales[0].id);
      },
      error: () => this.error('compras.reponer.load-error'),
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
  }

  nombre(value: MedicamentoListItem | string | null): string {
    return typeof value === 'object' && value !== null ? value.nombreComercial : (value ?? '');
  }

  elegirSucursal(id: string): void {
    this.sucursalId.set(id);
    this.cargar();
  }

  alternar(productoId: string): void {
    const marcados = new Set(this.marcados());
    if (!marcados.delete(productoId)) marcados.add(productoId);
    this.marcados.set(marcados);
  }

  guardarMinimo(productoId: string, valor: string): void {
    const minimo = Number(valor);
    if (valor.trim() === '' || !Number.isFinite(minimo) || minimo < 0) {
      this.error('compras.reponer.minimo-invalido');
      return;
    }
    this.service.guardarMinimo({ sucursalId: this.sucursalId(), productoId, minimo }).subscribe({
      next: () => {
        this.notifier.showSuccess(this.transloco.translate('compras.reponer.minimo-guardado'));
        this.cargar();
      },
      error: () => this.error('compras.reponer.minimo-error'),
    });
  }

  definirMinimo(): void {
    const producto = this.buscador.value;
    if (typeof producto !== 'object' || this.minimoNuevo.invalid) {
      this.minimoNuevo.markAsTouched();
      this.error('compras.reponer.elegir-producto');
      return;
    }
    this.guardarMinimo(producto.id, String(this.minimoNuevo.value));
    this.buscador.setValue('');
    this.minimoNuevo.reset();
  }

  generar(): void {
    const ids = [...this.marcados()];
    if (!ids.length) {
      this.error('compras.reponer.nada-marcado');
      return;
    }
    this.generando.set(true);
    this.service.generarPedidos({ sucursalId: this.sucursalId(), productoIds: ids }).subscribe({
      next: ordenes => {
        this.notifier.showSuccess(this.transloco.translate('compras.reponer.generados', { total: ordenes.length }));
        this.router.navigate(ordenes.length === 1 ? ['/compras', ordenes[0]] : ['/compras']);
      },
      error: () => {
        this.generando.set(false);
        this.error('compras.reponer.generar-error');
        this.cargar();
      },
    });
  }

  private cargar(): void {
    this.loading.set(true);
    this.service.porReponer(this.sucursalId()).subscribe({
      next: items => {
        this.items.set(items);
        // Everything that can be ordered starts selected
        this.marcados.set(new Set(items.filter(i => i.proveedorId).map(i => i.productoId)));
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error('compras.reponer.load-error');
      },
    });
  }

  private error(key: string): void {
    this.notifier.showError(this.transloco.translate(key));
  }
}
