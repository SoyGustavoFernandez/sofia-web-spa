import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { PageEvent } from '@angular/material/paginator';
import {
  TranslocoModule,
  TranslocoService,
  provideTranslocoScope,
} from '@jsverse/transloco';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { SearchStateService } from '@core/services/shared/search-state.service';
import { EmptyStateComponent } from '@shared/components/empty-state/empty-state.component';
import {
  BreadcrumbItem,
  PageHeaderComponent,
} from '@shared/components/page-header/page-header.component';
import { PermisoDirective } from '@shared/directives/permiso.directive';
import { MaterialModule } from '@shared/material.module';
import { toLocalDayStartIso } from '@shared/utils/date-only.util';
import {
  Cita,
  ESTADOS_CITA,
  EstadoCita,
  ICONO_ESTADO,
  SearchCitaParams,
} from '../models/cita.model';
import { CitaService } from '../services/cita.service';
import { tiempoDeAtraso } from '../models/atraso.util';

@Component({
  selector: 'app-citas-search',
  standalone: true,
  templateUrl: './citas-search.component.html',
  providers: [provideTranslocoScope('citas')],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    TranslocoModule,
    MaterialModule,
    PageHeaderComponent,
    PermisoDirective,
    EmptyStateComponent,
  ],
})
export class CitasSearchComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly service = inject(CitaService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly searchState = inject(SearchStateService);

  readonly estados = ESTADOS_CITA;
  readonly icono = (estado: EstadoCita): string => ICONO_ESTADO[estado];

  // Moment of the last search, against which overdue appointments are judged
  private readonly ahora = signal(Date.now());
  readonly atraso = (cita: Cita): string | null =>
    tiempoDeAtraso(cita, this.ahora());

  readonly showResults = signal(false);
  readonly sinRegistros = signal(false);
  readonly loading = signal(false);
  readonly items = signal<Cita[]>([]);
  readonly totalCount = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);

  // Today's agenda is what is usually looked for
  readonly searchForm = this.fb.group({
    desde: [new Date() as Date | null],
    hasta: [new Date() as Date | null],
    estado: [null as EstadoCita | null],
    pacienteNombre: [''],
  });

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.pacientesAtencion' },
    { label: 'breadcrumbs.citas', isActive: true },
  ];

  readonly displayedColumns = ['fechaHora', 'paciente', 'servicio', 'estado'];

  private get stateKey(): string {
    return this.router.url.split('?')[0];
  }

  ngOnInit(): void {
    this.comprobarSiHayRegistros();
    const saved = this.searchState.restore(this.stateKey);
    if (saved) {
      this.searchForm.patchValue(saved.formValues);
      this.pageIndex.set(saved.pageIndex);
      this.pageSize.set(saved.pageSize);
      this.search();
    }
  }

  // A failed check only hides the invitation: searching still reports its own errors
  private comprobarSiHayRegistros(): void {
    this.service.search({ pageNumber: 1, pageSize: 1 }).subscribe({
      next: result => this.sinRegistros.set(result.totalCount === 0),
      error: () => undefined,
    });
  }

  private filtros(): Omit<SearchCitaParams, 'pageNumber' | 'pageSize'> {
    const { desde, hasta, estado, pacienteNombre } = this.searchForm.value;
    // The upper bound is exclusive, so it is the start of the following day
    const siguiente = hasta
      ? new Date(hasta.getFullYear(), hasta.getMonth(), hasta.getDate() + 1)
      : null;
    return {
      desde: toLocalDayStartIso(desde),
      hasta: toLocalDayStartIso(siguiente),
      estado: estado ?? undefined,
      pacienteNombre: pacienteNombre || undefined,
    };
  }

  search(): void {
    this.loading.set(true);
    this.service
      .search({
        ...this.filtros(),
        pageNumber: this.pageIndex() + 1,
        pageSize: this.pageSize(),
      })
      .subscribe({
        next: result => {
          this.ahora.set(Date.now());
          this.items.set(result.items);
          this.totalCount.set(result.totalCount);
          if (result.totalCount > 0) this.sinRegistros.set(false);
          this.showResults.set(true);
          this.loading.set(false);
          this.searchState.save(this.stateKey, {
            formValues: this.searchForm.getRawValue(),
            pageIndex: this.pageIndex(),
            pageSize: this.pageSize(),
          });
        },
        error: () => {
          this.loading.set(false);
          this.notifier.showError(
            this.transloco.translate('citas.search.search-error')
          );
        },
      });
  }

  clear(): void {
    this.searchForm.reset({
      desde: new Date(),
      hasta: new Date(),
      estado: null,
      pacienteNombre: '',
    });
    this.showResults.set(false);
    this.items.set([]);
    this.totalCount.set(0);
    this.pageIndex.set(0);
    this.searchState.clear(this.stateKey);
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.search();
  }

  goToNew(): void {
    void this.router.navigate(['/citas/nueva']);
  }
}
