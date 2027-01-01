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
import { catchError, concatMap, debounceTime, distinctUntilChanged, from, map, of, switchMap, toArray } from 'rxjs';
import { MedicamentoListItem } from '../../medicamentos/models/medicamento.model';
import { MedicamentoService } from '../../medicamentos/services/medicamento.service';
import { SucursalPermitida } from '../../sucursales/models/sucursal.model';
import { SucursalService } from '../../sucursales/services/sucursal.service';
import { ProductoPorReponer } from '../models/compra.model';
import { CompraService } from '../services/compra.service';
import { MatDialog } from '@angular/material/dialog';
import { pedirConfirmacion } from '@shared/utils/confirmar.util';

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
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  readonly sucursales = signal<SucursalPermitida[]>([]);
  readonly sucursalId = signal('');
  readonly items = signal<ProductoPorReponer[]>([]);
  readonly marcados = signal<ReadonlySet<string>>(new Set());
  readonly loading = signal(false);
  readonly guardando = signal(false);
  // Minimums typed in the table and not saved yet, by product
  readonly cambios = signal<ReadonlyMap<string, string>>(new Map());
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
    this.cambios.set(new Map());
    this.sucursalId.set(id);
    this.cargar();
  }

  alternar(productoId: string): void {
    const marcados = new Set(this.marcados());
    if (!marcados.delete(productoId)) marcados.add(productoId);
    this.marcados.set(marcados);
  }

  anotarMinimo(fila: ProductoPorReponer, valor: string): void {
    const cambios = new Map(this.cambios());
    if (valor === String(fila.minimo)) cambios.delete(fila.productoId);
    else cambios.set(fila.productoId, valor);
    this.cambios.set(cambios);
  }

  guardarCambios(): void {
    const entradas = [...this.cambios()];
    pedirConfirmacion(this.dialog, this.transloco.translate('compras.confirmar.guardar-minimos.titulo'), this.transloco.translate('compras.confirmar.guardar-minimos.mensaje', { total: entradas.length })).subscribe(() => this.guardar(entradas));
  }

  descartarCambios(): void {
    pedirConfirmacion(this.dialog, this.transloco.translate('compras.confirmar.descartar-minimos.titulo'), this.transloco.translate('compras.confirmar.descartar-minimos.mensaje')).subscribe(() => this.cambios.set(new Map()));
  }

  definirMinimo(): void {
    const producto = this.buscador.value;
    if (typeof producto !== 'object' || this.minimoNuevo.invalid) {
      this.minimoNuevo.markAsTouched();
      this.error('compras.reponer.elegir-producto');
      return;
    }
    const minimo = String(this.minimoNuevo.value);
    pedirConfirmacion(this.dialog, this.transloco.translate('compras.confirmar.guardar-minimos.titulo'), this.transloco.translate('compras.confirmar.guardar-minimos.mensaje', { total: 1 })).subscribe(() => {
      this.guardar([[producto.id, minimo]]);
      this.buscador.setValue('');
      this.minimoNuevo.reset();
    });
  }

  generar(): void {
    const ids = [...this.marcados()];
    if (!ids.length) {
      this.error('compras.reponer.nada-marcado');
      return;
    }
    pedirConfirmacion(this.dialog, this.transloco.translate('compras.confirmar.generar.titulo'), this.transloco.translate('compras.confirmar.generar.mensaje', { total: ids.length })).subscribe(() => this.pedir(ids));
  }

  private pedir(ids: string[]): void {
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

  private guardar(entradas: [string, string][]): void {
    if (entradas.some(([, valor]) => valor.trim() === '' || !(Number(valor) >= 0))) {
      this.error('compras.reponer.minimo-invalido');
      return;
    }
    const sucursalId = this.sucursalId();
    this.guardando.set(true);
    from(entradas)
      .pipe(
        concatMap(([productoId, valor]) => this.service.guardarMinimo({ sucursalId, productoId, minimo: Number(valor) })),
        toArray(),
      )
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.notifier.showSuccess(this.transloco.translate('compras.reponer.minimo-guardado'));
          const cambios = new Map(this.cambios());
          for (const [productoId] of entradas) cambios.delete(productoId);
          this.cambios.set(cambios);
          this.cargar();
        },
        error: () => {
          this.guardando.set(false);
          this.error('compras.reponer.minimo-error');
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
