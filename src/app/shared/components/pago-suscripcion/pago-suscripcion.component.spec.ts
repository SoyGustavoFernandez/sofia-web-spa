import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { environment } from '@environment/environment';
import { ConfiguracionPago } from '@shared/models/pago-suscripcion.model';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { PagoSuscripcionComponent, formatoNumero, whatsappUrl } from './pago-suscripcion.component';

const URL = `${environment.api.baseurl}/api/v1/plataforma/pago`;
const QR = 'data:image/png;base64,iVBORw0KGgo=';
const COMPLETA: ConfiguracionPago = { whatsappNumero: '51987654321', yapeNumero: '987654321', instrucciones: 'Plan mensual', qrDataUrl: QR };

function setup(inputs: { empresa?: string; usuario?: string } = {}) {
  TestBed.configureTestingModule({
    imports: [PagoSuscripcionComponent],
    providers: [provideHttpClient(), provideHttpClientTesting(), provideNoopAnimations(), provideTranslocoTesting()],
  });
  const fixture = TestBed.createComponent(PagoSuscripcionComponent);
  if (inputs.empresa) fixture.componentRef.setInput('empresa', inputs.empresa);
  if (inputs.usuario) fixture.componentRef.setInput('usuario', inputs.usuario);
  fixture.detectChanges();
  const httpMock = TestBed.inject(HttpTestingController);
  const element = fixture.nativeElement as HTMLElement;
  const query = (testId: string) => element.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  return { fixture, httpMock, query };
}

describe('PagoSuscripcionComponent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('shows the QR, the wallet number grouped in threes, the instructions and the WhatsApp link', () => {
    const { fixture, httpMock, query } = setup({ empresa: 'Botica Sol' });

    httpMock.expectOne(URL).flush(COMPLETA);
    fixture.detectChanges();

    expect(query('pago-qr')?.getAttribute('src')).toBe(QR);
    expect(query('pago-yape')?.textContent).toContain('987 654 321');
    expect(query('pago-yape')?.textContent).toContain('suscripcion.pago.yapeNumeroAlternativa');
    expect(query('pago-instrucciones')?.textContent?.trim()).toBe('Plan mensual');
    const link = query('pago-whatsapp') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe(`https://wa.me/51987654321?text=${encodeURIComponent('suscripcion.pago.mensajeEmpresa')}`);
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
  });

  it('identifies the payer by username when no company is known, as on the login page', () => {
    const { fixture, httpMock, query } = setup({ usuario: 'ana' });

    httpMock.expectOne(URL).flush(COMPLETA);
    fixture.detectChanges();

    expect(query('pago-whatsapp')?.getAttribute('href')).toContain(encodeURIComponent('suscripcion.pago.mensajeUsuario'));
  });

  it('shows only what was configured', () => {
    const { fixture, httpMock, query } = setup();

    httpMock.expectOne(URL).flush({ whatsappNumero: null, yapeNumero: '987654321', instrucciones: null, qrDataUrl: null });
    fixture.detectChanges();

    expect(query('pago-qr')).toBeNull();
    expect(query('pago-instrucciones')).toBeNull();
    expect(query('pago-whatsapp')).toBeNull();
    expect(query('pago-yape')?.textContent).toContain('suscripcion.pago.yapeNumero');
    expect(query('pago-yape')?.textContent).not.toContain('yapeNumeroAlternativa');
  });

  it('tells the company to contact support while nothing is configured', () => {
    const { fixture, httpMock, query } = setup();

    httpMock.expectOne(URL).flush({ whatsappNumero: null, yapeNumero: null, instrucciones: null, qrDataUrl: null });
    fixture.detectChanges();

    expect(query('pago')).toBeNull();
    expect(query('pago-sin-configurar')?.textContent).toContain('suscripcion.pago.sinConfigurar');
  });

  it('offers a retry when the details cannot be loaded', () => {
    const { fixture, httpMock, query } = setup();

    httpMock.expectOne(URL).flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(query('pago-error')?.textContent).toContain('suscripcion.pago.loadError');

    query('pago-error')!.querySelector('button')!.click();
    httpMock.expectOne(URL).flush(COMPLETA);
    fixture.detectChanges();

    expect(query('pago-error')).toBeNull();
    expect(query('pago-qr')).not.toBeNull();
  });
});

describe('formatoNumero', () => {
  it('groups the digits in threes', () => {
    expect(formatoNumero('987654321')).toBe('987 654 321');
    expect(formatoNumero('51987654321')).toBe('519 876 543 21');
  });
});

describe('whatsappUrl', () => {
  it('encodes the message so accents and spaces survive the link', () => {
    expect(whatsappUrl('51987654321', 'Hola, pagué la suscripción & más')).toBe(
      'https://wa.me/51987654321?text=Hola%2C%20pagu%C3%A9%20la%20suscripci%C3%B3n%20%26%20m%C3%A1s',
    );
  });
});
