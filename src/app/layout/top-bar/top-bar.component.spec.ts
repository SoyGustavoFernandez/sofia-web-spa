import { OverlayContainer } from '@angular/cdk/overlay';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { provideSofiaDates } from '@shared/date/provide-sofia-dates';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { TopBarComponent } from './top-bar.component';

@Component({ standalone: true, template: '' })
class BlankComponent {}

describe('TopBarComponent', () => {
  const logout = jasmine.createSpy('logout');
  let fixture: ComponentFixture<TopBarComponent>;
  let overlay: HTMLElement;

  const button = (testId: string) =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      `[data-testid="${testId}"]`
    );
  const openProfile = () => {
    button('profile')?.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    logout.calls.reset();
    TestBed.configureTestingModule({
      imports: [TopBarComponent],
      providers: [
        provideRouter([{ path: 'cambiar-clave', component: BlankComponent }]),
        provideNoopAnimations(),
        provideTranslocoTesting(),
        ...provideSofiaDates(),
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({
              fullName: 'Cajero QA',
              nombreEmpresa: 'Botica QA',
            }),
            logout,
          },
        },
      ],
    });
    fixture = TestBed.createComponent(TopBarComponent);
    fixture.detectChanges();
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
  });

  it('identifies the user with initials and an accessible name', () => {
    expect(button('profile')?.textContent?.trim()).toBe('CQ');
    expect(button('profile')?.getAttribute('aria-label')).toBe(
      'header.profileMenu'
    );
  });

  it('shows who is signed in and the account actions', () => {
    openProfile();

    for (const text of [
      'Cajero QA',
      'Botica QA',
      'header.changePassword',
      'header.logout',
    ]) {
      expect(overlay.textContent).toContain(text);
    }
  });

  it('signs out from the profile menu', () => {
    openProfile();

    overlay.querySelector<HTMLButtonElement>('[data-testid="logout"]')?.click();

    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('opens the change password screen from the profile menu', async () => {
    openProfile();

    overlay
      .querySelector<HTMLAnchorElement>('[data-testid="change-password"]')
      ?.click();
    await fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/cambiar-clave');
  });

  it('asks the shell to toggle the menu', () => {
    const toggled = jasmine.createSpy('toggled');
    fixture.componentInstance.menuToggled.subscribe(toggled);

    button('menu-toggle')?.click();

    expect(toggled).toHaveBeenCalledTimes(1);
  });
});
