import { HttpTestingController } from '@angular/common/http/testing';

// Answers the "does the company have any record" request that search screens make on init
export function answerRecordCheck(httpMock: HttpTestingController, url: string, totalCount = 1): void {
  httpMock
    .expectOne(r => r.url === url && r.params.get('pageSize') === '1')
    .flush({ items: [], pageNumber: 1, totalPages: 1, totalCount });
}
