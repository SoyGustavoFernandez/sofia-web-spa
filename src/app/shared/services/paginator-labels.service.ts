import { Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { TranslocoService } from '@jsverse/transloco';

interface PaginatorTexts {
  itemsPerPage: string;
  nextPage: string;
  previousPage: string;
  firstPage: string;
  lastPage: string;
}

// Texts of every table paginator, in the language of the app
@Injectable()
export class PaginatorLabelsService extends MatPaginatorIntl {
  private readonly transloco = inject(TranslocoService);

  constructor() {
    super();
    this.transloco
      .selectTranslateObject<PaginatorTexts>('pagination')
      .pipe(takeUntilDestroyed())
      .subscribe(texts => {
        this.itemsPerPageLabel = texts.itemsPerPage;
        this.nextPageLabel = texts.nextPage;
        this.previousPageLabel = texts.previousPage;
        this.firstPageLabel = texts.firstPage;
        this.lastPageLabel = texts.lastPage;
        this.changes.next();
      });
  }

  override getRangeLabel = (
    page: number,
    pageSize: number,
    length: number
  ): string =>
    length === 0
      ? this.transloco.translate('pagination.rangeEmpty')
      : this.transloco.translate('pagination.range', {
          current: page + 1,
          total: Math.ceil(length / pageSize),
        });
}
