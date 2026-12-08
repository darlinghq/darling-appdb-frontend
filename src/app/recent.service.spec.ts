import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import { RecentService } from './recent.service';
import { PAGE_SIZE } from './category.service';

describe('RecentService', () => {
  let service: RecentService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(RecentService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('requests /api/recent with status, cpu, q, and pagination params', async () => {
    const resultPromise = firstValueFrom(service.getRecent({ status: 'gold', cpu: 'arm64', q: 'vlc', page: 2 }));

    const req = httpMock.expectOne(r => r.url === '/api/recent');
    expect(req.request.params.get('status')).toBe('gold');
    expect(req.request.params.get('cpu')).toBe('arm64');
    expect(req.request.params.get('q')).toBe('vlc');
    expect(req.request.params.get('from')).toBe(String(PAGE_SIZE));
    expect(req.request.params.get('count')).toBe(String(PAGE_SIZE));
    req.flush([{ name: 'VLC', shortName: 'VLC', status: 'gold' }], {
      headers: { 'X-Total-Count': '30' }
    });

    const page = await resultPromise;
    expect(page.total).toBe(30);
    expect(page.items[0].shortName).toBe('VLC');
  });

  it('omits empty filter params when requesting /api/recent without filters', async () => {
    const resultPromise = firstValueFrom(service.getRecent());

    const req = httpMock.expectOne(r => r.url === '/api/recent');
    expect(req.request.params.get('from')).toBe('0');
    expect(req.request.params.get('count')).toBe(String(PAGE_SIZE));
    expect(req.request.params.has('status')).toBe(false);
    expect(req.request.params.has('cpu')).toBe(false);
    expect(req.request.params.has('q')).toBe(false);
    req.flush([]);

    const page = await resultPromise;
    expect(page).toEqual({ items: [], total: 0 });
  });
});
