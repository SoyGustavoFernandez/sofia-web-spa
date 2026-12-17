import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import {
  TranslocoModule,
  TranslocoService,
  provideTranslocoScope,
} from '@jsverse/transloco';
import { MaterialModule } from '@shared/material.module';
import {
  PageHeaderComponent,
  BreadcrumbItem,
} from '@shared/components/page-header/page-header.component';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { AuditoriaService } from '../services/auditoria.service';
import { AuditoriaEventoDetalle } from '../models/auditoria.model';

@Component({
  selector: 'app-auditoria-detail',
  standalone: true,
  templateUrl: './auditoria-detail.component.html',
  providers: [provideTranslocoScope('auditoria')],
  imports: [CommonModule, TranslocoModule, MaterialModule, PageHeaderComponent],
})
export class AuditoriaDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(AuditoriaService);
  private readonly transloco = inject(TranslocoService);
  private readonly notifier = inject(ErrorNotifierService);

  readonly loading = signal(false);
  readonly evento = signal<AuditoriaEventoDetalle | null>(null);

  readonly breadcrumbs: BreadcrumbItem[] = [
    { label: 'breadcrumbs.home', route: '/dashboard' },
    { label: 'breadcrumbs.sistema' },
    { label: 'breadcrumbs.auditoria', route: '/auditoria' },
  ];

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    this.loading.set(true);
    this.service.getById(id).subscribe({
      next: data => {
        this.evento.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notifier.showError(
          this.transloco.translate('auditoria.detail.load-error')
        );
      },
    });
  }

  accionLabel(tipo: string): string {
    const key = `auditoria.acciones.${tipo}`;
    const label = this.transloco.translate(key);
    return label === key ? tipo : label;
  }

  // Payloads are stored as JSON text; anything that does not parse is shown as it was saved
  pretty(payload: string | null): string {
    if (!payload) return '';
    try {
      return JSON.stringify(JSON.parse(payload), null, 2);
    } catch {
      return payload;
    }
  }
}
