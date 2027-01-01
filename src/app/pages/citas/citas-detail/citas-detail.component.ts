import { Component, OnInit, inject, signal } from '@angular/core';
import {
  ReactiveFormsModule,
  FormBuilder,
  FormControl,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import {
  TranslocoModule,
  TranslocoService,
  provideTranslocoScope,
} from '@jsverse/transloco';
import { Observable, of } from 'rxjs';
import { debounceTime, switchMap } from 'rxjs/operators';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '@shared/components/confirm-dialog/confirm-dialog.component';
import {
  BreadcrumbItem,
  PageHeaderComponent,
} from '@shared/components/page-header/page-header.component';
import { PermisoDirective } from '@shared/directives/permiso.directive';
import { MaterialModule } from '@shared/material.module';
import { saveErrorKey } from '@shared/utils/save-error-key.util';
import { ServicioCatalogo } from '../../catalogo-servicios/models/servicio-catalogo.model';
import { ServicioCatalogoService } from '../../catalogo-servicios/services/servicio-catalogo.service';
import { PacienteListItem } from '../../pacientes/models/paciente.model';
import { PacienteService } from '../../pacientes/services/paciente.service';
import { Cita, EstadoCita, unirFechaHora } from '../models/cita.model';
import { CitaService } from '../services/cita.service';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

const SAVE_ERROR_KEYS: Record<string, string> = {
  'CitaServicio.FechaPasada': 'citas.detail.fecha-pasada',
  'CitaServicio.YaCerrada': 'citas.detail.ya-cerrada',
  'CitaServicio.NotFound': 'citas.detail.not-found',
};

@Component({
  selector: 'app-citas-detail',
  standalone: true,
  templateUrl: './citas-detail.component.html',
  providers: [provideTranslocoScope('citas')],
  imports: [ConfirmarDirective, 
    ReactiveFormsModule,
    RouterModule,
    TranslocoModule,
    MaterialModule,
    PageHeaderComponent,
    PermisoDirective,
  ],
})
export class CitasDetailComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(CitaService);
  private readonly pacienteService = inject(PacienteService);
  private readonly servicioService = inject(ServicioCatalogoService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly dialog = inject(MatDialog);

  readonly EstadoCita = EstadoCita;
  readonly isNew = signal(false);
  readonly isEditMode = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly cita = signal<Cita | null>(null);
  readonly pacientes = signal<PacienteListItem[]>([]);
  readonly servicios = signal<ServicioCatalogo[]>([]);
  readonly hoy = new Date();

  readonly pacienteBusqueda = new FormControl<string | PacienteListItem>('');
  private pacienteId: string | null = null;
  private entityId: string | null = null;

  readonly form = inject(FormBuilder).group({
    servicioId: ['', Validators.required],
    fecha: [new Date() as Date | null, Validators.required],
    hora: [null as Date | null, Validators.required],
    aceptaRecordatorio: [false],
  });

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.pacientesAtencion' },
    { label: 'breadcrumbs.citas', route: '/citas' },
  ];

  readonly nombrePaciente = (p: PacienteListItem | string | null): string =>
    typeof p === 'string' ? p : (p?.nombreApellidos ?? '');

  constructor() {
    this.pacienteBusqueda.valueChanges
      .pipe(
        debounceTime(300),
        switchMap(valor => {
          // Typing again drops the previous choice, so only a patient picked from the list is saved
          if (typeof valor !== 'string') return of(null);
          this.pacienteId = null;
          return valor
            ? this.pacienteService.search({
                nombreApellidos: valor,
                pageNumber: 1,
                pageSize: 20,
              })
            : of(null);
        }),
        takeUntilDestroyed()
      )
      .subscribe(result => this.pacientes.set(result?.items ?? []));
  }

  ngOnInit(): void {
    this.servicioService.search({ pageNumber: 1, pageSize: 100 }).subscribe({
      next: result => this.servicios.set(result.items),
      error: () =>
        this.notifier.showError(
          this.transloco.translate('citas.detail.load-error')
        ),
    });

    this.entityId = this.route.snapshot.paramMap.get('id');
    if (!this.entityId) {
      this.isNew.set(true);
      this.isEditMode.set(true);
      return;
    }
    this.form.disable();
    this.pacienteBusqueda.disable({ emitEvent: false });
    this.load();
  }

  seleccionarPaciente(paciente: PacienteListItem): void {
    this.pacienteId = paciente.id;
  }

  private load(): void {
    this.loading.set(true);
    this.service.getById(this.entityId!).subscribe({
      next: cita => {
        this.mostrar(cita);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notifier.showError(
          this.transloco.translate('citas.detail.load-error')
        );
      },
    });
  }

  private mostrar(cita: Cita): void {
    this.cita.set(cita);
    this.pacienteId = cita.pacienteId;
    this.pacienteBusqueda.setValue(cita.pacienteNombre ?? '', {
      emitEvent: false,
    });
    const fecha = new Date(cita.fechaHora);
    this.form.patchValue({
      servicioId: cita.servicioId,
      fecha,
      hora: fecha,
      aceptaRecordatorio: cita.aceptaRecordatorio,
    });
  }

  enterEditMode(): void {
    this.isEditMode.set(true);
    this.form.enable();
  }

  cancelEdit(): void {
    if (this.isNew()) {
      void this.router.navigate(['/citas']);
      return;
    }
    this.isEditMode.set(false);
    const actual = this.cita();
    if (actual) this.mostrar(actual);
    this.form.disable();
  }

  save(): void {
    if (this.form.invalid || !this.pacienteId) {
      this.form.markAllAsTouched();
      this.pacienteBusqueda.markAsTouched();
      if (!this.pacienteId)
        this.notifier.showError(
          this.transloco.translate('citas.detail.elige-paciente')
        );
      return;
    }
    const v = this.form.getRawValue();
    const body = {
      pacienteId: this.pacienteId,
      servicioId: v.servicioId!,
      fechaHora: unirFechaHora(v.fecha!, v.hora!),
      aceptaRecordatorio: !!v.aceptaRecordatorio,
    };
    this.saving.set(true);
    const guardar: Observable<unknown> = this.isNew()
      ? this.service.programar(body)
      : this.service.reprogramar(this.entityId!, body);
    guardar.subscribe({
      next: () => {
        this.notifier.showSuccess(
          this.transloco.translate('citas.detail.save-success')
        );
        void this.router.navigate(['/citas']);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.notifier.showError(
          this.transloco.translate(
            saveErrorKey(err, SAVE_ERROR_KEYS, 'citas.detail.save-error')
          )
        );
      },
    });
  }

  cerrar(estado: EstadoCita): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: this.transloco.translate(`citas.detail.confirmar-${estado}`),
        message: this.transloco.translate('citas.detail.confirmar-mensaje'),
      } as ConfirmDialogData,
      width: '400px',
    });
    ref.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) return;
      this.service.cerrar(this.entityId!, estado).subscribe({
        next: () => this.load(),
        error: (err: unknown) =>
          this.notifier.showError(
            this.transloco.translate(
              saveErrorKey(err, SAVE_ERROR_KEYS, 'citas.detail.save-error')
            )
          ),
      });
    });
  }
}
