import { Injectable } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { SoftwareFilter, SoftwareOverview, toHttpParams } from './category.service';
import { Submitter } from './software.service';

export interface RecentSubmission extends SoftwareOverview {
  submittedAt?: string;
  submitter?: Submitter;
}

export type RecentFilter = SoftwareFilter;

export interface RecentPage {
  items: RecentSubmission[];
  total: number;
}

@Injectable({
  providedIn: 'root'
})
export class RecentService {
  constructor(private httpClient: HttpClient) {}

  /** Paginated list of recent submissions across AppDB, newest first. */
  public getRecent(filter?: RecentFilter): Observable<RecentPage> {
    return this.httpClient
      .get<RecentSubmission[]>('/api/recent', { params: toHttpParams(filter), observe: 'response' })
      .pipe(map((response: HttpResponse<RecentSubmission[]>) => {
        const items = response.body ?? [];
        const total = Number(response.headers.get('X-Total-Count'));
        return { items, total: Number.isFinite(total) && total >= items.length ? total : items.length };
      }));
  }
}
