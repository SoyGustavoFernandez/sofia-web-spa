import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { environment } from '@environment/environment';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { ConfiguracionPago, QR_MAX_BYTES } from '@shared/models/pago-suscripcion.model';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { ConfiguracionPagoComponent } from './configuracion-pago.component';
import { aceptarConfirmaciones } from '@shared/testing/confirmacion-testing.providers';

const URL = `${environment.api.baseurl}/api/v1/plataforma/pago`;
const QR = 'data:image/png;base64,iVBORw0KGgo=';
const GUARDADA: ConfiguracionPago = { whatsappNumero: '51987654321', yapeNumero: '987654321', instrucciones: 'Plan mensual', qrDataUrl: QR };
const VACIA: ConfiguracionPago = { whatsappNumero: null, yapeNumero: null, instrucciones: null, qrDataUrl: null };

function setup(inicial: ConfiguracionPago = GUARDADA) {
  const notifier = jasmine.createSpyObj<ErrorNotifierService>('ErrorNotifierService', ['showError', 'showSuccess', 'showServerError']);
  aceptarConfirmaciones();
  TestBed.configureTestingModule({
    imports: [ConfiguracionPagoComponent],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      provideNoopAnimations(),
      provideTranslocoTesting(),
      { provide: ErrorNotifierService, useValue: notifier },
    ],
  });
  const fixture = TestBed.createComponent(ConfiguracionPagoComponent);
  const httpMock = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  httpMock.expectOne(URL).flush(inicial);
  httpMock.expectOne(`${environment.api.baseurl}/api/v1/legal/titular`).flush({});
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  const query = (testId: string) => element.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  return { fixture, component: fixture.componentInstance, httpMock, notifier, query };
}

function elegirArchivo(input: HTMLElement, file: File): void {
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change'));
}

function archivo(nombre: string, tipo: string, bytes = 10): File {
  return new File([new Uint8Array(bytes)], nombre, { type: tipo });
}

describe('ConfiguracionPagoComponent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('opens read-only with the published values and QR', () => {
    const { component, query } = setup();

    expect(component.form.disabled).toBeTrue();
    expect(component.form.getRawValue()).toEqual({ whatsappNumero: '51987654321', yapeNumero: '987654321', instrucciones: 'Plan mensual' });
    expect(query('qr-vista')?.getAttribute('src')).toBe(QR);
    expect(query('guardar')).toBeNull();
    expect(query('qr-input')).toBeNull();
  });

  it('says there is no QR yet on a fresh installation', () => {
    const { query } = setup(VACIA);

    expect(query('qr-vista')).toBeNull();
    expect(query('qr-vacio')?.textContent).toContain('suscripcion.config.qrVacio');
  });

  it('does not save while the WhatsApp number is missing or malformed', () => {
    const { fixture, component, httpMock, query } = setup(VACIA);
    query('editar')!.click();
    fixture.detectChanges();

    query('guardar')!.click();
    expect(component.form.controls.whatsappNumero.hasError('required')).toBeTrue();

    component.form.controls.whatsappNumero.setValue('+51 987 654 321');
    query('guardar')!.click();
    expect(component.form.controls.whatsappNumero.hasError('pattern')).toBeTrue();

    component.form.patchValue({ whatsappNumero: '51987654321', yapeNumero: '98765' });
    query('guardar')!.click();
    expect(component.form.controls.yapeNumero.hasError('pattern')).toBeTrue();

    httpMock.expectNone(req => req.method === 'PUT');
  });

  it('sends the fields and the picked image as multipart, then reloads read-only', () => {
    const { fixture, component, httpMock, notifier, query } = setup(VACIA);
    query('editar')!.click();
    fixture.detectChanges();
    const imagen = archivo('yape.png', 'image/png');

    component.form.patchValue({ whatsappNumero: '51987654321', yapeNumero: '987654321', instrucciones: '  Plan mensual  ' });
    elegirArchivo(query('qr-input')!, imagen);
    fixture.detectChanges();
    expect(query('qr-pendiente')).not.toBeNull();
    query('guardar')!.click();

    const req = httpMock.expectOne(r => r.method === 'PUT' && r.url === URL);
    const body = req.request.body as FormData;
    expect(body.get('whatsappNumero')).toBe('51987654321');
    expect(body.get('yapeNumero')).toBe('987654321');
    expect(body.get('instrucciones')).toBe('Plan mensual');
    expect((body.get('qr') as File).name).toBe('yape.png');

    req.flush(null);
    httpMock.expectOne(r => r.method === 'GET' && r.url === URL).flush(GUARDADA);
    fixture.detectChanges();

    expect(notifier.showSuccess).toHaveBeenCalledOnceWith('suscripcion.config.saveSuccess');
    expect(component.isEditMode()).toBeFalse();
    expect(query('qr-pendiente')).toBeNull();
    expect(query('qr-vista')?.getAttribute('src')).toBe(QR);
  });

  it('keeps the published QR when no new image is picked and clears optional fields left blank', () => {
    const { fixture, component, httpMock, query } = setup();
    query('editar')!.click();
    fixture.detectChanges();

    component.form.patchValue({ yapeNumero: '', instrucciones: '   ' });
    query('guardar')!.click();

    const body = httpMock.expectOne(r => r.method === 'PUT').request.body as FormData;
    expect(body.has('qr')).toBeFalse();
    expect(body.has('yapeNumero')).toBeFalse();
    expect(body.has('instrucciones')).toBeFalse();
  });

  it('rejects files that are not PNG or JPG, or heavier than the limit, without touching the preview', () => {
    const { fixture, query } = setup();
    query('editar')!.click();
    fixture.detectChanges();

    elegirArchivo(query('qr-input')!, archivo('qr.svg', 'image/svg+xml'));
    fixture.detectChanges();
    expect(query('qr-error')?.textContent).toContain('suscripcion.config.qrFormatoInvalido');

    elegirArchivo(query('qr-input')!, archivo('grande.png', 'image/png', QR_MAX_BYTES + 1));
    fixture.detectChanges();
    expect(query('qr-error')?.textContent).toContain('suscripcion.config.qrTamanoInvalido');

    expect(query('qr-pendiente')).toBeNull();
    expect(query('qr-vista')?.getAttribute('src')).toBe(QR);
  });

  it('discards the picked image and the edits on cancel', () => {
    const { fixture, component, query } = setup();
    query('editar')!.click();
    fixture.detectChanges();
    component.form.controls.whatsappNumero.setValue('51000000000');
    elegirArchivo(query('qr-input')!, archivo('otro.png', 'image/png'));
    fixture.detectChanges();

    component.cancelEdit();
    fixture.detectChanges();

    expect(component.form.getRawValue().whatsappNumero).toBe('51987654321');
    expect(component.form.disabled).toBeTrue();
    expect(query('qr-pendiente')).toBeNull();
    expect(query('qr-vista')?.getAttribute('src')).toBe(QR);
  });

  it('explains an image the API rejects and stays in edit mode', () => {
    const { fixture, component, httpMock, notifier, query } = setup();
    query('editar')!.click();
    fixture.detectChanges();
    query('guardar')!.click();

    httpMock.expectOne(r => r.method === 'PUT').flush({ code: 'ConfiguracionPago.Qr.Formato' }, { status: 400, statusText: 'Bad Request' });

    expect(notifier.showServerError).toHaveBeenCalledOnceWith(jasmine.anything(), 'suscripcion.config.qrFormatoInvalido');
    expect(component.isEditMode()).toBeTrue();
  });
});
