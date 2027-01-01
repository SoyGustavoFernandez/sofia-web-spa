import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoModule, provideTranslocoScope } from '@jsverse/transloco';
import { Observable } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { AperturarCajaDialogComponent } from '../../pos/dialogs/aperturar-caja-dialog/aperturar-caja-dialog.component';
import { PrimerosPasos } from './models/onboarding.model';
import { PrimerProductoDialogComponent } from './primer-producto-dialog.component';
import { SerieBoletaDialogComponent } from './serie-boleta-dialog.component';
import { OnboardingService } from './services/onboarding.service';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

export type PasoId = 'local' | 'serie' | 'producto' | 'caja' | 'venta';

export interface Paso {
  id: PasoId;
  hecho: boolean;
  // The first pending step is highlighted; selling waits until everything before it is done
  actual: boolean;
  bloqueado: boolean;
}

export function pasosDe(estado: PrimerosPasos): Paso[] {
  const hechos: [PasoId, boolean][] = [
    ['local', true],
    ['serie', estado.serieBoleta],
    ['producto', estado.productoConStock],
    ['caja', estado.cajaAbierta],
    ['venta', false],
  ];
  const actual = hechos.find(([, hecho]) => !hecho)?.[0];
  return hechos.map(([id, hecho]) => ({ id, hecho, actual: id === actual, bloqueado: id === 'venta' && actual !== 'venta' }));
}

function claveOculto(empresaId: string): string {
  return `sofia_primeros_pasos_oculto_${empresaId}`;
}

// Guides the company administrator from sign-up to the first sale; progress comes from real data, not from clicks
@Component({
  selector: 'app-primeros-pasos',
  standalone: true,
  templateUrl: './primeros-pasos.component.html',
  styleUrl: './primeros-pasos.component.scss',
  providers: [provideTranslocoScope('primerosPasos')],
  imports: [ConfirmarDirective, RouterModule, MatButtonModule, MatIconModule, TranslocoModule],
})
export class PrimerosPasosComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly service = inject(OnboardingService);
  private readonly dialog = inject(MatDialog);

  readonly estado = signal<PrimerosPasos | null>(null);
  readonly oculto = signal(false);

  readonly pasos = computed<Paso[]>(() => {
    const estado = this.estado();
    return estado?.mostrar ? pasosDe(estado) : [];
  });
  readonly completados = computed(() => this.pasos().filter(paso => paso.hecho).length);

  ngOnInit(): void {
    // A failed load only hides the guide: the dashboard reports permission errors on its own
    this.auth.loadPermissions().subscribe({
      next: perfil => {
        if (!perfil.roles.some(rol => rol.toLowerCase() === 'admin')) return;
        this.oculto.set(this.leerOculto());
        this.cargar();
      },
      error: () => undefined,
    });
  }

  ocultar(oculto: boolean): void {
    this.oculto.set(oculto);
    // Only a per-browser convenience, so a blocked storage is not an error
    try {
      localStorage.setItem(claveOculto(this.auth.empresaId() ?? ''), String(oculto));
    } catch {
      return;
    }
  }

  configurarSerie(): void {
    this.alCerrar(
      this.dialog.open(SerieBoletaDialogComponent, { width: '440px', data: { sucursalId: this.estado()!.sucursalId } }).afterClosed(),
    );
  }

  agregarProducto(): void {
    this.alCerrar(this.dialog.open(PrimerProductoDialogComponent, { width: '640px' }).afterClosed());
  }

  abrirCaja(): void {
    this.alCerrar(this.dialog.open(AperturarCajaDialogComponent, { width: '420px' }).afterClosed());
  }

  private alCerrar(cierre: Observable<unknown>): void {
    cierre.subscribe(guardado => {
      if (guardado) this.cargar();
    });
  }

  private cargar(): void {
    this.service.primerosPasos().subscribe({
      next: estado => this.estado.set(estado),
      error: () => undefined,
    });
  }

  private leerOculto(): boolean {
    try {
      return localStorage.getItem(claveOculto(this.auth.empresaId() ?? '')) === 'true';
    } catch {
      return false;
    }
  }
}
