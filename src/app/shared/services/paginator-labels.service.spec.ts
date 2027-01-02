import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { PaginatorLabelsService } from './paginator-labels.service';

describe('PaginatorLabelsService', () => {
  let labels: PaginatorLabelsService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            es: {
              pagination: {
                nextPage: 'Siguiente',
                range: 'Página {{current}} de {{total}}',
                rangeEmpty: 'Vacío',
              },
            },
            en: {
              pagination: {
                nextPage: 'Next',
                range: 'Page {{current}} of {{total}}',
                rangeEmpty: 'Empty',
              },
            },
          },
          translocoConfig: { availableLangs: ['es', 'en'], defaultLang: 'es' },
          preloadLangs: true,
        }),
      ],
      providers: [PaginatorLabelsService],
    });
    labels = TestBed.inject(PaginatorLabelsService);
  });

  it('counts pages instead of records', () => {
    expect(labels.getRangeLabel(1, 10, 25)).toBe('Página 2 de 3');
    expect(labels.getRangeLabel(0, 10, 0)).toBe('Vacío');
  });

  it('follows the language of the app', () => {
    expect(labels.nextPageLabel).toBe('Siguiente');

    TestBed.inject(TranslocoService).setActiveLang('en');

    expect(labels.nextPageLabel).toBe('Next');
    expect(labels.getRangeLabel(0, 10, 25)).toBe('Page 1 of 3');
  });
});
