import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { RouterTestingModule } from '@angular/router/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';

import { SoftwareDetailComponent } from './software-detail.component';
import { StatusBadgeComponent } from '../status-badge/status-badge.component';
import { ReportBylineComponent } from '../report-byline/report-byline.component';
import { MarkdownPipe } from '../markdown/markdown.pipe';
import { MaterialModule } from '../material.module';
import { StarButtonComponent } from '../star-button/star-button.component';
import { AuthService } from '../auth.service';
import { of } from 'rxjs';
import { signal, WritableSignal } from '@angular/core';
import { vi } from 'vitest';

describe('SoftwareDetailComponent links', () => {
  let fixture: ComponentFixture<SoftwareDetailComponent>;
  let http: HttpTestingController;

  function load(software: object) {
    fixture = TestBed.createComponent(SoftwareDetailComponent);
    fixture.detectChanges();
    http.expectOne(r => r.url.startsWith('/api/software/')).flush(software);
    http.match('/api/category');
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function linkByText(root: HTMLElement, text: string): HTMLAnchorElement | undefined {
    return Array.from(root.querySelectorAll('a')).find(a => a.textContent?.includes(text));
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [RouterTestingModule, MaterialModule],
      declarations: [SoftwareDetailComponent, StatusBadgeComponent, ReportBylineComponent, MarkdownPipe],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
  });

  const base = { name: 'app', cpu: [], free: true, categories: [] };
  const version = { version: '1.0', download: 'https://dl.example.com/app.zip', issues: [], lastReport: null };

  it('shows the product link as Website and the version download as Download', () => {
    const el = load({ ...base, links: { product: 'https://product.example.com' }, lastVersion: version });
    expect(linkByText(el, 'Website')?.getAttribute('href')).toBe('https://product.example.com');
    expect(linkByText(el, 'Download')?.getAttribute('href')).toBe('https://dl.example.com/app.zip');
  });

  it('does not repeat the product link in the extra links list', () => {
    const el = load({ ...base, links: { product: 'https://product.example.com', source: 'https://src.example.com' }, lastVersion: version });
    expect(el.querySelectorAll('.software-links li').length).toBe(1);
    expect(linkByText(el, 'source')?.getAttribute('href')).toBe('https://src.example.com');
  });

  it('omits Website when there is no product link and Download when there is no download URL', () => {
    const el = load({ ...base, links: {}, lastVersion: { ...version, download: '' } });
    expect(linkByText(el, 'Website')).toBeUndefined();
    expect(linkByText(el, 'Download')).toBeUndefined();
  });

  it('still shows Website when the software has no versions yet', () => {
    const el = load({ ...base, links: { product: 'https://product.example.com' }, lastVersion: null });
    expect(linkByText(el, 'Website')?.getAttribute('href')).toBe('https://product.example.com');
    expect(linkByText(el, 'Download')).toBeUndefined();
  });

  it('shows the supported CPU architectures', () => {
    const el = load({ ...base, cpu: ['x86-64', 'arm64'], links: {}, lastVersion: version });
    const cpus = Array.from(el.querySelectorAll('.cpu-list li')).map(li => li.textContent?.trim());
    expect(cpus).toEqual(['x86-64', 'arm64']);
  });

  it('links each CPU architecture to its explanation', () => {
    const el = load({ ...base, cpu: ['i386', 'ppc'], links: {}, lastVersion: version });
    const hrefs = Array.from(el.querySelectorAll('.cpu-list li a')).map(a => a.getAttribute('href'));
    expect(hrefs).toEqual(['/cpu-architectures#i386', '/cpu-architectures#ppc']);
  });

  it('links each CPU architecture to its explanation', () => {
    const el = load({ ...base, cpu: ['i386', 'ppc'], links: {}, lastVersion: version });
    const hrefs = Array.from(el.querySelectorAll('.cpu-list li a')).map(a => a.getAttribute('href'));
    expect(hrefs).toEqual(['/cpu-architectures#i386', '/cpu-architectures#ppc']);
  });

  it('omits the CPU list when none are given', () => {
    const el = load({ ...base, cpu: [], links: {}, lastVersion: version });
    expect(el.querySelector('.cpu-list')).toBeNull();
  });
});

describe('SoftwareDetailComponent wishlist votes', () => {
  let http: HttpTestingController;
  let user: WritableSignal<{ login: string } | null>;

  const app = { name: 'app', links: {}, cpu: [], free: true, categories: [], lastVersion: null };

  function load(software: object): HTMLElement {
    const fixture = TestBed.createComponent(SoftwareDetailComponent);
    fixture.detectChanges();
    http.expectOne(r => r.url.startsWith('/api/software/')).flush(software);
    http.match('/api/category');
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => {
    user = signal({ login: 'ann' });
    TestBed.configureTestingModule({
      imports: [RouterTestingModule, MaterialModule],
      declarations: [SoftwareDetailComponent, StatusBadgeComponent, ReportBylineComponent, MarkdownPipe, StarButtonComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: AuthService, useValue: { user, waitUntilChecked: () => of(true) } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
  });

  it('shows nothing when the app was not on the wishlist', () => {
    const el = load(app);
    expect(el.querySelector('app-star-button')).toBeNull();
    expect(el.textContent).not.toContain('wishlist');
  });

  it('shows the votes of each entry that asked for the app, linked to it', () => {
    const el = load({ ...app, wishlist: [
      { slug: 'app', name: 'App', votes: 7, myVote: true },
      { slug: 'app-pro', name: 'App Pro', votes: 2 }
    ] });
    const refs = Array.from(el.querySelectorAll('.wishlist-ref'));
    expect(refs.map(r => r.querySelector('.star-count')?.textContent?.trim())).toEqual(['7', '2']);
    expect(refs.map(r => r.querySelector('button')?.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
    expect(refs.map(r => r.querySelector('a')?.getAttribute('href'))).toEqual(['/wishlist/app', '/wishlist/app-pro']);
    expect(refs[0].textContent).toContain('Requested on the wishlist');
  });

  it('names the entry for assistive technology', () => {
    const el = load({ ...app, wishlist: [
      { slug: 'app', name: 'App', votes: 7, myVote: true },
      { slug: 'app-pro', name: 'App Pro', votes: 2 }
    ] });
    const refs = Array.from(el.querySelectorAll('.wishlist-ref'));
    expect(refs.map(r => r.querySelector('button')?.getAttribute('aria-label')))
      .toEqual(['Remove your vote for App on the wishlist', 'Vote for App Pro on the wishlist']);
    expect(refs.map(r => r.querySelector('a .visually-hidden')?.textContent?.trim())).toEqual(['for App', 'for App Pro']);
  });

  it('sends a logged-out visitor to log in instead of voting', () => {
    user.set(null);
    const el = load({ ...app, wishlist: [{ slug: 'app', name: 'App', votes: 7 }] });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const button = el.querySelector<HTMLButtonElement>('.wishlist-ref button')!;
    expect(button.getAttribute('aria-pressed')).toBe('false');
    button.click();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnTo: TestBed.inject(Router).url } });
    http.expectNone('/api/wishlist/app/vote');
  });

  it('votes on the wishlist entry, not on the app', () => {
    const el = load({ ...app, wishlist: [{ slug: 'app-pro', name: 'App Pro', votes: 2 }] });
    el.querySelector<HTMLButtonElement>('.wishlist-ref button')!.click();
    http.expectOne({ method: 'POST', url: '/api/wishlist/app-pro/vote' });
  });
});

describe('SoftwareDetailComponent history', () => {
  let http: HttpTestingController;

  function load(software: object): HTMLElement {
    const fixture = TestBed.createComponent(SoftwareDetailComponent);
    fixture.detectChanges();
    http.expectOne(r => r.url.startsWith('/api/software/')).flush(software);
    http.match('/api/category');
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [RouterTestingModule, MaterialModule],
      declarations: [SoftwareDetailComponent, StatusBadgeComponent, ReportBylineComponent, MarkdownPipe],
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ name: 'app' }) } } }]
    });
    http = TestBed.inject(HttpTestingController);
  });

  const base = { name: 'app', links: {}, cpu: [], free: true, categories: [] };

  it('shows who submitted the current report, linked to GitHub', () => {
    const el = load({
      ...base,
      lastVersion: {
        version: '2.0', download: '', issues: [],
        lastReport: { status: 'gold', description: 'works', submitter: { name: 'Alice', login: 'alice' }, submittedAt: '2026-06-01T00:00:00Z' }
      }
    });
    const a = el.querySelector('.report a[href="https://github.com/alice"]');
    expect(a).not.toBeNull();
  });

  it('lists every version with links to its page', () => {
    const el = load({
      ...base,
      lastVersion: { version: '2.0', download: '', issues: [], lastReport: null },
      versions: [
        { version: '2.0', reportCount: 2, status: 'gold', submittedAt: '2026-06-01T10:00:00Z' },
        { version: '1.0', reportCount: 0 }
      ]
    });
    const rows = el.querySelectorAll('.version-history li');
    expect(rows.length).toBe(2);
    expect(rows[0].querySelector('a')!.getAttribute('href')).toBe('/software/app/versions/2.0');
    expect(rows[1].querySelector('a')!.getAttribute('href')).toBe('/software/app/versions/1.0');
    expect(rows[0].querySelector('app-status-badge')).not.toBeNull();
    expect(rows[1].querySelector('app-status-badge')).toBeNull();
    expect(rows[1].textContent).toContain('0 reports');
    expect(rows[0].querySelector('time')?.textContent).toContain('2026');
    expect(rows[1].querySelector('time')).toBeNull();
  });

  it('links versions by their id and shows their display text', () => {
    const el = load({
      ...base,
      lastVersion: { id: '2.0_beta', version: '2.0 beta', download: '', issues: [], lastReport: null },
      versions: [
        { id: '2.0_beta', version: '2.0 beta', reportCount: 0 },
        { id: '1.0', version: '1.0', reportCount: 0 }
      ]
    });
    const link = el.querySelector('.version-history li a')!;
    expect(link.getAttribute('href')).toBe('/software/app/versions/2.0_beta');
    expect(link.textContent).toContain('v2.0 beta');
  });

  it('hides the history with a single version or none', () => {
    let el = load({ ...base, lastVersion: { version: '1.0', download: '', issues: [], lastReport: null }, versions: [{ version: '1.0', reportCount: 0 }] });
    expect(el.querySelector('.version-history')).toBeNull();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [RouterTestingModule, MaterialModule],
      declarations: [SoftwareDetailComponent, StatusBadgeComponent, ReportBylineComponent, MarkdownPipe],
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ name: 'app' }) } } }]
    });
    http = TestBed.inject(HttpTestingController);
    el = load({ ...base, lastVersion: null });
    expect(el.querySelector('.version-history')).toBeNull();
  });

  it('shows the history for a single version that has several reports', () => {
    const el = load({
      ...base,
      lastVersion: { version: '1.0', download: '', issues: [], lastReport: null },
      versions: [{ version: '1.0', reportCount: 3, status: 'gold' }]
    });
    const rows = el.querySelectorAll('.version-history li');
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('3 reports');
    expect(rows[0].querySelector('a')!.getAttribute('href')).toBe('/software/app/versions/1.0');
  });

  it('shows the commit link next to the byline', () => {
    const el = load({
      ...base,
      lastVersion: {
        version: '1.0', download: '', issues: [],
        lastReport: { status: 'gold', description: 'x', commit: '0123456789abcdef0123456789abcdef01234567', commitUrl: 'https://github.com/darlinghq/darling-appdb-database/commit/0123456789abcdef0123456789abcdef01234567' }
      }
    });
    expect(el.querySelector('.report a.commit-link')?.textContent?.trim()).toBe('0123456');
  });
});

describe('SoftwareDetailComponent category icons', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [RouterTestingModule, MaterialModule],
      declarations: [SoftwareDetailComponent, StatusBadgeComponent, ReportBylineComponent, MarkdownPipe],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
  });

  it('shows the category icon next to its name, and none for categories without one', () => {
    const fixture = TestBed.createComponent(SoftwareDetailComponent);
    fixture.detectChanges();
    http.expectOne(r => r.url.startsWith('/api/software/')).flush({
      name: 'app', links: {}, cpu: [], free: true, categories: ['games', 'misc'], lastVersion: null
    });
    http.expectOne('/api/category').flush({
      games: { name: { en: 'Games' }, icon: '/api/category/games/icon' },
      misc: { name: { en: 'Misc' } }
    });
    fixture.detectChanges();

    const chips = (fixture.nativeElement as HTMLElement).querySelectorAll('mat-chip');
    expect(chips.length).toBe(2);
    const img = chips[0].querySelector('img.category-icon');
    expect(img?.getAttribute('src')).toBe('/api/category/games/icon');
    expect(img?.getAttribute('alt')).toBe('');
    expect(chips[0].textContent).toContain('Games');
    expect(chips[1].querySelector('img')).toBeNull();
  });
});

