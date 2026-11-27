import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import {
  TranslocoModule,
  TranslocoService,
  provideTranslocoScope,
} from '@jsverse/transloco';
import { of } from 'rxjs';
import { debounceTime, switchMap } from 'rxjs/operators';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import {
  BreadcrumbItem,
  PageHeaderComponent,
} from '@shared/components/page-header/page-header.component';
import { MaterialModule } from '@shared/material.module';
import { ServicioCatalogo } from '../../catalogo-servicios/models/servicio-catalogo.model';
import { ServicioCatalogoService } from '../../catalogo-servicios/services/servicio-catalogo.service';
import { PacienteListItem } from '../../pacientes/models/paciente.model';
import { PacienteService } from '../../pacientes/services/paciente.service';
import {
  CompraPaciente,
  ORIGENES_MEDICAMENTO,
  OrigenMedicamento,
} from '../models/atencion.model';
import { AtencionPendienteService } from '../services/atencion-pendiente.service';
import { CitaService } from '../services/cita.service';

@Component({
  selector: 'app-citas-atender',
  standalone: true,
  templateUrl: './citas-atender.component.html',
  providers: [provideTranslocoScope('citas')],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    TranslocoModule,
    MaterialModule,
    PageHeaderComponent,
  ],
})
export class CitasAtenderComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly citaService = inject(CitaService);
  private readonly servicioService = inject(ServicioCatalogoService);
  private readonly pacienteService = inject(PacienteService);
  private readonly pendiente = inject(AtencionPendienteService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);

  readonly Origen = OrigenMedicamento;
  readonly origenes = ORIGENES_MEDICAMENTO;
  readonly citaId = signal<string | null>(null);
  readonly servicios = signal<ServicioCatalogo[]>([]);
  readonly pacientes = signal<PacienteListItem[]>([]);
  readonly paciente = signal<PacienteListItem | null>(null);
  readonly compras = signal<CompraPaciente[]>([]);

  readonly pacienteBusqueda = new FormControl<string | PacienteListItem>('', {
    nonNullable: true,
  });

  // Nothing is preselected: whoever attends states what happened
  readonly form = inject(FormBuilder).group({
    servicioId: [''],
    origen: [null as OrigenMedicamento | null],
    compra: [null as CompraPaciente | null],
    medicamentoTraido: [''],
    dosis: [''],
    resultado: [''],
  });

  private readonly servicioId = toSignal(
    this.form.controls.servicioId.valueChanges
  );
  readonly origen = toSignal(this.form.controls.origen.valueChanges, {
    initialValue: null,
  });
  readonly servicio = computed(() => {
    const id = this.servicioId() ?? this.form.controls.servicioId.value;
    return this.servicios().find(s => s.id === id) ?? null;
  });
  readonly requierePaciente = computed(
    () =>
      !!this.servicio() &&
      (this.servicio()!.aplicaMedicamento || this.servicio()!.registraResultado)
  );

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
          if (typeof valor !== 'string') return of(null);
          this.elegirPaciente(null);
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
    this.citaId.set(this.route.snapshot.paramMap.get('id'));
    this.servicioService.search({ pageNumber: 1, pageSize: 100 }).subscribe({
      next: result => this.servicios.set(result.items),
      error: () => this.error('citas.detail.load-error'),
    });

    const id = this.citaId();
    if (!id) return;
    this.citaService.getById(id).subscribe({
      next: cita => {
        this.form.controls.servicioId.setValue(cita.servicioId);
        this.pacienteBusqueda.setValue(cita.pacienteNombre ?? '', {
          emitEvent: false,
        });
        this.pacienteBusqueda.disable({ emitEvent: false });
        if (cita.pacienteId) {
          this.pacienteService.getById(cita.pacienteId).subscribe({
            next: paciente => this.elegirPaciente(paciente),
            error: () => this.error('citas.detail.load-error'),
          });
        }
      },
      error: () => this.error('citas.detail.load-error'),
    });
  }

  elegirPaciente(paciente: PacienteListItem | null): void {
    this.paciente.set(paciente);
    this.compras.set([]);
    this.form.controls.compra.setValue(null);
    if (!paciente) return;
    this.citaService.comprasPaciente(paciente.id).subscribe({
      next: compras => this.compras.set(compras),
      error: () => this.error('citas.detail.load-error'),
    });
  }

  continuar(): void {
    const servicio = this.servicio();
    if (!servicio) {
      this.error('citas.atender.elige-servicio');
      return;
    }
    const falta = this.queFalta(servicio);
    if (falta) {
      this.error(falta);
      return;
    }

    const v = this.form.getRawValue();
    const aplica = servicio.aplicaMedicamento;
    const antes = aplica && v.origen === OrigenMedicamento.CompradoAntes;
    this.pendiente.guardar({
      servicioNombre: servicio.nombre,
      precio: servicio.precio,
      paciente: this.paciente(),
      datos: {
        servicioId: servicio.id,
        citaId: this.citaId() ?? undefined,
        origen: aplica ? v.origen! : undefined,
        loteId: antes ? v.compra!.loteId : undefined,
        ventaPreviaId: antes ? v.compra!.ventaId : undefined,
        medicamentoTraido:
          aplica && v.origen === OrigenMedicamento.TraidoPorPaciente
            ? v.medicamentoTraido!.trim()
            : undefined,
        dosis: aplica ? v.dosis!.trim() : undefined,
        resultado: servicio.registraResultado ? v.resultado!.trim() : undefined,
      },
    });
    void this.router.navigate(['/pos/nueva']);
  }

  private queFalta(servicio: ServicioCatalogo): string | null {
    const v = this.form.getRawValue();
    if (this.requierePaciente() && !this.paciente())
      return 'citas.detail.elige-paciente';
    if (servicio.aplicaMedicamento) {
      if (v.origen == null) return 'citas.atender.elige-origen';
      if (v.origen === OrigenMedicamento.CompradoAntes && !v.compra)
        return 'citas.atender.elige-compra';
      if (
        v.origen === OrigenMedicamento.TraidoPorPaciente &&
        !v.medicamentoTraido?.trim()
      )
        return 'citas.atender.falta-medicamento';
      if (!v.dosis?.trim()) return 'citas.atender.falta-dosis';
    }
    return servicio.registraResultado && !v.resultado?.trim()
      ? 'citas.atender.falta-resultado'
      : null;
  }

  private error(key: string): void {
    this.notifier.showError(this.transloco.translate(key));
  }
}
