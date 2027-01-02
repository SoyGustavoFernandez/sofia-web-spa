import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { PageHeaderComponent } from './page-header.component';

@Component({ standalone: true, template: '' })
class BlankComponent {}

describe('PageHeaderComponent', () => {
  let fixture: ComponentFixture<PageHeaderComponent>;
  const page = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PageHeaderComponent],
      providers: [
        provideRouter([{ path: '**', component: BlankComponent }]),
        provideTranslocoTesting(),
      ],
    });
    fixture = TestBed.createComponent(PageHeaderComponent);
    fixture.componentRef.setInput('title', 'Lotes');
  });

  it('links the previous steps and marks the last one as the current page', () => {
    fixture.componentRef.setInput('breadcrumbItems', [
      { label: 'inicio', route: '/dashboard' },
      { label: 'inventario' },
      { label: 'lotes', route: '/lotes', isActive: true },
    ]);
    fixture.detectChanges();

    expect(page().querySelector('h1')?.textContent).toBe('Lotes');
    expect(
      Array.from(page().querySelectorAll('a')).map(a => a.getAttribute('href'))
    ).toEqual(['/dashboard']);
    expect(page().querySelector('[aria-current="page"]')?.textContent).toBe(
      'lotes'
    );
  });

  it('goes to the given route from the back button', async () => {
    fixture.componentRef.setInput('backRoute', '/lotes');
    fixture.detectChanges();

    page().querySelector('button')?.click();
    await fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/lotes');
  });

  it('returns to the previous page when there is no route', () => {
    const back = spyOn(TestBed.inject(Location), 'back');
    fixture.detectChanges();

    page().querySelector('button')?.click();

    expect(back).toHaveBeenCalledTimes(1);
  });

  it('hides the back button when the page has nowhere to return', () => {
    fixture.componentRef.setInput('showBackButton', false);
    fixture.detectChanges();

    expect(page().querySelector('button')).toBeNull();
  });
});
