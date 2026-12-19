import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class GrandExchangeService {
  private readonly http = inject(HttpClient);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly base = environment.apiBaseUrl;

  /** Returns all GE prices (large payload — use batch when possible). */
  getAllPrices(): Observable<Record<number, number>> {
    if (!this.isBrowser) return of({});
    return this.http.get<Record<number, number>>(`${this.base}/prices`);
  }

  getPrice(itemId: number): Observable<number> {
    if (!this.isBrowser) return of(0);
    return this.http.get<number>(`${this.base}/prices/${itemId}`);
  }

  getPricesBatch(itemIds: number[]): Observable<Record<number, number>> {
    if (!this.isBrowser) return of({});
    return this.http.post<Record<number, number>>(`${this.base}/prices/batch`, itemIds);
  }
}
