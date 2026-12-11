import {
  Component,
  OnChanges,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { interval } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService } from '@core/auth/auth.service';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '@shared/components/confirm-dialog/confirm-dialog.component';
import { toLocalDayStartIso } from '@shared/utils/date-only.util';
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { tiempoDeAtraso } from '../../citas/models/atraso.util';
import { Cita, EstadoCita, ICONO_ESTADO } from '../../citas/models/cita.model';
import { CitaService } from '../../citas/services/cita.service';
import { telefonoWhatsApp } from './whatsapp.util';

const CERRAR_ERROR_KEYS: Record<string, string> = {
  'CitaServicio.NotFound': 'dashboard.serviciosHoy.errorNoEncontrada',
  'CitaServicio.YaCerrada': 'dashboard.serviciosHoy.errorYaCerrada',
};

const UNA_HORA_MS = 60 * 60 * 1000;
const MAXIMO = 50;

// Today's appointments of the branch, with the free reminder sent by hand through WhatsApp
@Component({
  selector: 'app-servicios-hoy',
  standalone: true,
  templateUrl: './servicios-hoy.component.html',
  styleUrl: './servicios-hoy.component.scss',
  imports: [
    CommonModule,
    MatDialogModule,
    RouterModule,
    MatButtonModule,
    MatIconModule,
    TranslocoModule,
  ],
})
export class ServiciosHoyComponent implements OnChanges {
  private readonly service = inject(CitaService);
  private readonly auth = inject(AuthService);
  private readonly transloco = inject(TranslocoService);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(ErrorNotifierService);

  // Changes every time the dashboard is refreshed
  readonly momento = input<Date | null>(null);

  readonly EstadoCita = EstadoCita;
  readonly citas = signal<Cita[]>([]);
  readonly total = signal(0);
  readonly cargado = signal(false);
  readonly error = signal(false);
  readonly puedeAtender = computed(() =>
    this.auth.hasPermission('Servicios', 'Crear')
  );
  readonly puedeCerrar = computed(() =>
    this.auth.hasPermission('Servicios', 'Actualizar')
  );
  private readonly ahora = signal(Date.now());
  // The message is built once the dashboard translations are available
  private readonly idioma = toSignal(
    this.transloco.selectTranslation('dashboard')
  );

  constructor() {
    interval(60_000)
      .pipe(
        map(() => Date.now()),
        takeUntilDestroyed()
      )
      .subscribe(ahora => this.ahora.set(ahora));
  }

  ngOnChanges(): void {
    this.cargar();
  }

  cargar(): void {
    const hoy = new Date();
    const manana = new Date(
      hoy.getFullYear(),
      hoy.getMonth(),
      hoy.getDate() + 1
    );
    this.ahora.set(hoy.getTime());
    this.error.set(false);
    this.service
      .search({
        desde: toLocalDayStartIso(hoy),
        hasta: toLocalDayStartIso(manana),
        pageNumber: 1,
        pageSize: MAXIMO,
      })
      .subscribe({
        next: result => {
          this.citas.set(result.items);
          this.total.set(result.totalCount);
          this.cargado.set(true);
        },
        error: () => this.error.set(true),
      });
  }

  icono(estado: EstadoCita): string {
    return ICONO_ESTADO[estado];
  }

  esPronto(cita: Cita): boolean {
    const falta = new Date(cita.fechaHora).getTime() - this.ahora();
    return (
      cita.estado === EstadoCita.Programada &&
      falta >= 0 &&
      falta <= UNA_HORA_MS
    );
  }

  atraso(cita: Cita): string | null {
    return tiempoDeAtraso(cita, this.ahora());
  }

  noAsistio(cita: Cita): void {
    const data: ConfirmDialogData = {
      title: this.transloco.translate('dashboard.serviciosHoy.confirmarTitulo'),
      message: this.transloco.translate(
        'dashboard.serviciosHoy.confirmarMensaje',
        { paciente: cita.pacienteNombre }
      ),
    };
    this.dialog
      .open(ConfirmDialogComponent, { data, width: '400px' })
      .afterClosed()
      .subscribe((confirmado: boolean) => {
        if (!confirmado) return;
        this.service.cerrar(cita.id, EstadoCita.NoAsistio).subscribe({
          next: () => this.cargar(),
          error: (err: unknown) =>
            this.notifier.showError(
              this.transloco.translate(
                saveErrorKey(err, CERRAR_ERROR_KEYS, 'dashboard.serviciosHoy.errorCerrar')
              )
            ),
        });
      });
  }

  enlaceRecordatorio(cita: Cita): string | null {
    const telefono = telefonoWhatsApp(cita.pacienteContacto);
    if (
      cita.estado !== EstadoCita.Programada ||
      this.atraso(cita) ||
      !cita.aceptaRecordatorio ||
      !telefono ||
      !this.idioma()
    )
      return null;
    const fecha = new Date(cita.fechaHora);
    const dos = (n: number): string => String(n).padStart(2, '0');
    const mensaje = this.transloco.translate('dashboard.serviciosHoy.mensaje', {
      paciente: cita.pacienteNombre,
      servicio: cita.servicioNombre,
      hora: `${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`,
      botica: this.auth.nombreEmpresa() || cita.sucursalNombre,
    });
    return `https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`;
  }

  motivoSinRecordatorio(cita: Cita): string | null {
    if (cita.estado !== EstadoCita.Programada || this.atraso(cita)) return null;
    if (!cita.aceptaRecordatorio) return 'dashboard.serviciosHoy.noAcepta';
    return telefonoWhatsApp(cita.pacienteContacto)
      ? null
      : 'dashboard.serviciosHoy.sinTelefono';
  }
}
