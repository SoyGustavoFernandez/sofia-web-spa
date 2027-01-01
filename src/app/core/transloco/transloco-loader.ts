import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Translation, TranslocoLoader } from '@jsverse/transloco';
import { Observable } from 'rxjs';

// Browsers kept copies of the unversioned files without asking the server; nginx now makes them revalidate
const CACHE_VERSION = 2;

@Injectable({ providedIn: 'root' })
export class TranslocoHttpLoader implements TranslocoLoader {
  private readonly http = inject(HttpClient);

  getTranslation(langPath: string): Observable<Translation> {
    return this.http.get<Translation>(`/i18n/${langPath}.json?v=${CACHE_VERSION}`);
  }
}
