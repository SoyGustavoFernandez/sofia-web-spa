import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import {
  TranslocoModule,
  TranslocoService,
  provideTranslocoScope,
} from '@jsverse/transloco';
import { MaterialModule } from '@shared/material.module';
import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';
import { PageHeaderComponent } from '@shared/components/page-header/page-header.component';
import { AuthService } from '@core/auth/auth.service';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { TransferenciaService } from '../services/transferencia.service';
import { Opcion, Transferencia, estados } from '../models/transferencia.model';

@Component({
  standalone: true,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    MaterialModule,
    TranslocoModule,
    EmptyStateComponent,
    PageHeaderComponent,
  ],
  providers: [provideTranslocoScope('transferencias')],
  templateUrl: './transferencias-search.component.html',
})
export class TransferenciasSearchComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(TransferenciaService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly i18n = inject(TranslocoService);
  readonly columnas = ['id', 'origen', 'destino', 'estado'];
  readonly breadcrumbs = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.inventario' },
    { label: 'nav.transferencias', isActive: true },
  ];
  readonly estados = estados;
  readonly filas = signal<Transferencia[] | null>(null);
  readonly sedes = signal<Opcion[]>([]);
  readonly total = signal(0);
  readonly pagina = signal(0);
  readonly tam = signal(10);
  readonly filtro = inject(FormBuilder).nonNullable.group({
    estado: '',
    atencion: false,
    sede: '',
  });
  private secuencia = 0;
  readonly sinRegistros = signal(false);
  constructor() {
    this.api.buscar(1, 1, '', false, '').subscribe({
      next: datos => this.sinRegistros.set(datos.totalCount === 0),
      error: err => this.error(err),
    });
    this.api.opciones('sucursales').subscribe({
      next: datos => this.sedes.set(datos),
      error: err => this.error(err),
    });
  }
  buscar(pagina = 0, tam = this.tam()) {
    const token = ++this.secuencia;
    const { estado, atencion, sede } = this.filtro.getRawValue();
    this.api.buscar(pagina + 1, tam, estado, atencion, sede).subscribe({
      next: datos => {
        if (token !== this.secuencia) return;
        this.aplicados = { estado, atencion, sede };
        this.filas.set(datos.items);
        this.total.set(datos.totalCount);
        this.pagina.set(pagina);
        this.tam.set(tam);
      },
      error: err => this.error(err),
    });
  }
  private aplicados = { estado: '', atencion: false, sede: '' };
  exportar() {
    const traduccion = (clave: string) =>
      this.i18n.translate<string>('transferencias.' + clave);
    const headers = [
      'cols.id',
      'cols.origen',
      'cols.destino',
      'cols.estado',
      'dialog.fechaDespacho',
      'dialog.fechaRecepcion',
    ].map(traduccion);
    const estadosExport = Object.fromEntries(
      this.estados.map(estado => [estado, traduccion('flujo.' + estado)])
    );
    const { estado, atencion, sede } = this.aplicados;
    this.api
      .exportar(
        headers,
        this.i18n.getActiveLang() === 'es' ? 'dd/MM/yyyy' : 'MM/dd/yyyy',
        estadosExport,
        estado,
        atencion,
        sede
      )
      .subscribe({
        next: archivo => {
          const url = URL.createObjectURL(archivo);
          const enlace = document.createElement('a');
          enlace.href = url;
          enlace.download = 'transferencias.xlsx';
          enlace.click();
          URL.revokeObjectURL(url);
        },
        error: err => this.error(err),
      });
  }
  limpiar() {
    this.secuencia++;
    this.filtro.reset();
    this.filas.set(null);
  }
  private error(err: unknown) {
    this.notifier.showServerError(
      err,
      this.i18n.translate('transferencias.messages.errorGeneric')
    );
  }
}
