import {
  Component,
  OnInit,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { MaterialModule } from '@shared/material.module';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { AnalisisRecetaIa } from '../models/receta-medica.model';
import { RecetaMedicaService } from '../services/receta-medica.service';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

// Gate of the AI prescription reading: the company must accept that the image is sent to Google before anything can be analyzed
@Component({
  selector: 'app-analisis-ia-aviso',
  standalone: true,
  templateUrl: './analisis-ia-aviso.component.html',
  styleUrl: './analisis-ia-aviso.component.scss',
  imports: [ConfirmarDirective, TranslocoModule, MaterialModule],
})
export class AnalisisIaAvisoComponent implements OnInit {
  private readonly service = inject(RecetaMedicaService);
  private readonly notifier = inject(ErrorNotifierService);
  private readonly transloco = inject(TranslocoService);

  readonly permiteDesactivar = input(false);
  readonly activoChange = output<boolean>();

  readonly estado = signal<AnalisisRecetaIa | null>(null);
  readonly error = signal(false);
  readonly guardando = signal(false);
  readonly acepta = signal(false);

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.error.set(false);
    this.service.getAnalisisIa().subscribe({
      next: estado => {
        this.estado.set(estado);
        this.activoChange.emit(estado.activo);
      },
      error: () => this.error.set(true),
    });
  }

  configurar(activar: boolean): void {
    if (activar && !this.acepta()) return;

    this.guardando.set(true);
    this.service.configurarAnalisisIa(activar, activar).subscribe({
      next: () => {
        this.guardando.set(false);
        this.acepta.set(false);
        this.cargar();
      },
      error: () => {
        this.guardando.set(false);
        this.notifier.showError(
          this.transloco.translate('recetasMedicas.analisisIa.save-error')
        );
      },
    });
  }
}
