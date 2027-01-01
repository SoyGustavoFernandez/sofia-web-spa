import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslocoModule, provideTranslocoScope } from '@jsverse/transloco';
import { of } from 'rxjs';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  switchMap,
} from 'rxjs/operators';
import { MaterialModule } from '@shared/material.module';
import { toDateOnly } from '@shared/utils/date-only.util';
import { EmpleadoService } from '../../empleados/services/empleado.service';
import { Empleado } from '../../empleados/models/empleado.model';
import { ActaDestruccionDatos } from '../models/cuarentena.model';
import { ConfirmarDirective } from '@shared/directives/confirmar.directive';

@Component({
  selector: 'app-acta-destruccion-dialog',
  standalone: true,
  templateUrl: './acta-destruccion-dialog.component.html',
  providers: [provideTranslocoScope('cuarentena')],
  imports: [ConfirmarDirective, 
    ReactiveFormsModule,
    TranslocoModule,
    MatDialogModule,
    MaterialModule,
  ],
})
export class ActaDestruccionDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly empleadoService = inject(EmpleadoService);
  private readonly dialogRef = inject(
    MatDialogRef<ActaDestruccionDialogComponent, ActaDestruccionDatos>
  );

  readonly empleados = signal<Empleado[]>([]);
  readonly form = this.fb.group({
    numeroResolucionInterna: [
      '',
      [Validators.required, Validators.maxLength(50)],
    ],
    empresaResiduosBiocontaminados: [
      '',
      [Validators.required, Validators.maxLength(150)],
    ],
    manifiestoTransporteDoc: ['', Validators.maxLength(50)],
    fechaEjecucion: [new Date() as Date | null, Validators.required],
    regente: [null as Empleado | string | null, Validators.required],
  });

  constructor() {
    this.form.controls.regente.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap(term =>
          term && typeof term === 'string'
            ? this.empleadoService
                .search({ nombres: term, pageNumber: 1, pageSize: 20 })
                .pipe(catchError(() => of({ items: [] as Empleado[] })))
            : of({ items: [] as Empleado[] })
        ),
        takeUntilDestroyed()
      )
      .subscribe(result => this.empleados.set(result.items));
  }

  displayEmpleado = (e: Empleado | string | null): string =>
    e && typeof e === 'object' ? e.nombre_Completo : (e ?? '');

  confirmar(): void {
    const v = this.form.getRawValue();
    // The regent must be picked from the list, typed text is not an employee
    if (typeof v.regente === 'string')
      this.form.controls.regente.setErrors({ required: true });
    this.form.markAllAsTouched();
    if (this.form.invalid || !v.regente || typeof v.regente === 'string')
      return;

    this.dialogRef.close({
      numeroResolucionInterna: v.numeroResolucionInterna!.trim(),
      empresaResiduosBiocontaminados: v.empresaResiduosBiocontaminados!.trim(),
      manifiestoTransporteDoc: v.manifiestoTransporteDoc?.trim() || null,
      fechaEjecucion: toDateOnly(v.fechaEjecucion)!,
      regenteResponsableId: v.regente.id,
    });
  }
}
