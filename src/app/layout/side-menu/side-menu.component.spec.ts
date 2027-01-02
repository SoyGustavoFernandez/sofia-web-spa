import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '@environment/environment';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { SideMenuComponent } from './side-menu.component';

describe('SideMenuComponent', () => {
  it('shows the prescription reading locked, without a link to open it', () => {
    TestBed.configureTestingModule({
      imports: [SideMenuComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideTranslocoTesting()],
    });
    const fixture = TestBed.createComponent(SideMenuComponent);
    TestBed.inject(HttpTestingController)
      .expectOne(r => r.url.startsWith(environment.api.baseurl))
      .flush({ roles: ['Cajero'], permisos: [{ modulo: 'Recetas', accion: 'Leer' }] });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    const locked = host.querySelector('.locked');
    expect(locked?.textContent).toContain('generic-labels.soon');
    expect(locked?.querySelector('a')).toBeNull();
    expect(host.querySelector('a[href="/recetas-medicas/escanear"]')).toBeNull();
    expect(host.querySelector('a[href="/recetas-medicas"]')).not.toBeNull();
  });
});
