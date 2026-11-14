import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoModule, provideTranslocoScope } from '@jsverse/transloco';
import { AuthService } from '@core/auth/auth.service';
import {
  PagoSuscripcionDialogComponent,
  PagoSuscripcionDialogData,
} from '@shared/components/pago-suscripcion/pago-suscripcion-dialog.component';
import { EmpresaDto, EstadoEmpresa } from '../../empresa/models/empresa.model';
import { EmpresaService } from '../../empresa/services/empresa.service';

// The notice appears this many days before the subscription or trial expires
export const DIAS_AVISO_VENCIMIENTO = 7;

const MS_POR_DIA = 86_400_000;

export interface AvisoVencimiento {
  dias: number;
  fecha: string;
  enPrueba: boolean;
}

// Null while the company is not close to expiring; an already expired company never gets here because the API rejects it
export function avisoVencimiento(empresa: EmpresaDto, ahora: Date): AvisoVencimiento | null {
  if (!empresa.estaVigente) return null;
  const dias = Math.ceil((new Date(empresa.fechaVencimiento).getTime() - ahora.getTime()) / MS_POR_DIA);
  if (dias > DIAS_AVISO_VENCIMIENTO) return null;
  return { dias: Math.max(dias, 1), fecha: empresa.fechaVencimiento, enPrueba: empresa.estado === EstadoEmpresa.TrialActivo };
}

// Warns whoever can read the company (its administrator) that the subscription is about to expire and how to pay it
@Component({
  selector: 'app-suscripcion-aviso',
  standalone: true,
  templateUrl: './suscripcion-aviso.component.html',
  styleUrl: './suscripcion-aviso.component.scss',
  providers: [provideTranslocoScope('suscripcion')],
  imports: [DatePipe, MatButtonModule, MatIconModule, TranslocoModule],
})
export class SuscripcionAvisoComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly service = inject(EmpresaService);
  private readonly dialog = inject(MatDialog);

  readonly aviso = signal<AvisoVencimiento | null>(null);

  ngOnInit(): void {
    // A failed load only hides the notice: the dashboard reports permission errors on its own
    this.auth.loadPermissions().subscribe({
      next: () => this.cargar(),
      error: () => undefined,
    });
  }

  private cargar(): void {
    if (!this.auth.hasPermission('Empresas')) return;
    const empresaId = this.auth.empresaId();
    if (!empresaId) return;
    this.service.getById(empresaId).subscribe({
      next: empresa => this.aviso.set(avisoVencimiento(empresa, new Date())),
      error: () => undefined,
    });
  }

  verComoPagar(): void {
    this.dialog.open<PagoSuscripcionDialogComponent, PagoSuscripcionDialogData>(PagoSuscripcionDialogComponent, {
      width: '420px',
      data: { empresa: this.auth.nombreEmpresa() },
    });
  }
}
