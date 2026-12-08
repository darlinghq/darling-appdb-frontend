import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import { CategoryService, PAGE_SIZE } from './category.service';

describe('CategoryService', () => {
  let service: CategoryService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });
    service = TestBed.inject(CategoryService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('passes through the icon URL when the backend provides one', async () => {
    const resultPromise = firstValueFrom(service.getCategories());

    httpMock.expectOne('/api/category').flush({
      audio: { name: { en: 'Music & Audio' }, icon: '/api/category/audio/icon' }
    });

    expect((await resultPromise)[0].icon).toBe('/api/category/audio/icon');
  });

  it('extracts the English display name from the backend locale map', async () => {
    const resultPromise = firstValueFrom(service.getCategories());

    const req = httpMock.expectOne('/api/category');
    req.flush({
      business: { name: { en: 'Business', de: 'Geschäft' } }
    });

    expect(await resultPromise).toEqual([
      { id: 'business', name: 'Business', link: '/category/business' }
    ]);
  });

  it('falls back to any available locale when English is missing', async () => {
    const resultPromise = firstValueFrom(service.getCategories());

    const req = httpMock.expectOne('/api/category');
    req.flush({
      business: { name: { de: 'Geschäft' } }
    });

    expect(await resultPromise).toEqual([
      { id: 'business', name: 'Geschäft', link: '/category/business' }
    ]);
  });

  it('getCategoryName resolves the display name for a known id', async () => {
    const resultPromise = firstValueFrom(service.getCategoryName('productivity'));

    const req = httpMock.expectOne('/api/category');
    req.flush({
      productivity: { name: { en: 'Productivity' } }
    });

    expect(await resultPromise).toBe('Productivity');
  });

  it('getCategoryName falls back to the id when the category is unknown', async () => {
    const resultPromise = firstValueFrom(service.getCategoryName('does-not-exist'));

    const req = httpMock.expectOne('/api/category');
    req.flush({
      productivity: { name: { en: 'Productivity' } }
    });

    expect(await resultPromise).toBe('does-not-exist');
  });

  it('getCategoryContents sends status, cpu, q and the page as query params', async () => {
    const resultPromise = firstValueFrom(service.getCategoryContents('productivity', { status: 'gold', cpu: 'arm64', q: 'calc', page: 2 }));

    const req = httpMock.expectOne(r => r.url === '/api/category/productivity');
    expect(req.request.params.get('status')).toBe('gold');
    expect(req.request.params.get('cpu')).toBe('arm64');
    expect(req.request.params.get('q')).toBe('calc');
    expect(req.request.params.get('from')).toBe(String(PAGE_SIZE));
    expect(req.request.params.get('count')).toBe(String(PAGE_SIZE));
    req.flush([{ name: 'pearCalc', shortName: 'pearcalc' }], { headers: { 'X-Total-Count': '30' } });

    expect(await resultPromise).toEqual({ items: [{ name: 'pearCalc', shortName: 'pearcalc' }], total: 30 });
  });

  it('getCategoryContents asks for the first page when no filter is given', async () => {
    const resultPromise = firstValueFrom(service.getCategoryContents('productivity'));

    const req = httpMock.expectOne(r => r.url === '/api/category/productivity');
    expect(req.request.params.keys().sort()).toEqual(['count', 'from']);
    expect(req.request.params.get('from')).toBe('0');
    req.flush([], { headers: { 'X-Total-Count': '0' } });

    expect(await resultPromise).toEqual({ items: [], total: 0 });
  });

  it('falls back to the returned items as the total when the backend sends no X-Total-Count', async () => {
    const resultPromise = firstValueFrom(service.getCategoryContents('productivity'));
    httpMock.expectOne(r => r.url === '/api/category/productivity').flush([{ name: 'A', shortName: 'a' }]);

    expect(await resultPromise).toEqual({ items: [{ name: 'A', shortName: 'a' }], total: 1 });
  });

  it('search hits /api/search with the given query params', async () => {
    const resultPromise = firstValueFrom(service.search({ q: 'pear', page: 3 }));

    const req = httpMock.expectOne(r => r.url === '/api/search');
    expect(req.request.params.get('q')).toBe('pear');
    expect(req.request.params.get('from')).toBe(String(2 * PAGE_SIZE));
    req.flush([{ name: 'pearCalc', shortName: 'pearcalc' }], { headers: { 'X-Total-Count': '49' } });

    expect(await resultPromise).toEqual({ items: [{ name: 'pearCalc', shortName: 'pearcalc' }], total: 49 });
  });
});
