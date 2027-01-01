import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { DATE_PIPE_DEFAULT_OPTIONS } from '@angular/common';
import { RouterTestingModule } from '@angular/router/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';

import { SoftwareDetailComponent } from './software-detail.component';
import { StatusBadgeComponent } from '../status-badge/status-badge.component';
import { ReportBylineComponent } from '../report-byline/report-byline.component';
import { MarkdownPipe } from '../markdown/markdown.pipe';
import { MaterialModule } from '../material.module';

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


describe('SoftwareDetailComponent known issues', () => {
  let fixture: ComponentFixture<SoftwareDetailComponent>;
  let http: HttpTestingController;

  const app = { name: 'my app', links: {}, cpu: [], free: true, categories: [], lastVersion: null };
  const url = '/api/software/my%20app/issues';

  const known = {
    appIssue: { number: 7, url: 'https://github.com/darlinghq/darling-appdb-database/issues/7', state: 'open' },
    bugs: [
      { number: 1, title: '<img src=x> crash', state: 'open', stateReason: '', url: 'https://github.com/darlinghq/darling/issues/1' },
      { number: 2, title: 'hang', state: 'closed', stateReason: 'completed', url: 'https://github.com/darlinghq/darling/issues/2' },
      { number: 3, title: 'odd', state: 'closed', stateReason: 'not_planned', url: 'https://github.com/darlinghq/darling/issues/3' },
      { number: 4, title: 'twice', state: 'closed', stateReason: 'duplicate', url: 'javascript:alert(1)' }
    ],
    fixes: [
      { ref: 'darlinghq/darling#10', url: 'https://github.com/darlinghq/darling/pull/10', title: 'Fix crash', landedAt: '2026-06-15T12:00:00Z', released: false },
      { ref: 'darlinghq/darling#11', url: 'https://github.com/darlinghq/darling/pull/11', title: 'Fix hang', released: true },
      { ref: 'darlinghq/darling#12', url: 'https://github.com.evil.example/pull/12', title: 'Fix odd', landedAt: '2026-06-16T12:00:00Z', released: true }
    ]
  };

  function load(): HTMLElement {
    fixture = TestBed.createComponent(SoftwareDetailComponent);
    fixture.detectChanges();
    http.expectOne('/api/software/my app').flush(app);
    http.match('/api/category');
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function answer(body: object): HTMLElement {
    const el = load();
    http.expectOne(url).flush(body);
    fixture.detectChanges();
    return el;
  }

  function fail(status: number): HTMLElement {
    const el = load();
    http.expectOne(url).flush({ message: 'x' }, { status, statusText: 'x' });
    fixture.detectChanges();
    return el;
  }

  /** One string per row: its parts, whose separating whitespace the template drops. */
  const rows = (el: HTMLElement, selector: string) =>
    Array.from(el.querySelectorAll(selector)).map(row => Array.from(row.children).map(c => c.textContent!.trim()).join(' '));

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [RouterTestingModule, MaterialModule],
      declarations: [SoftwareDetailComponent, StatusBadgeComponent, ReportBylineComponent, MarkdownPipe],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ name: 'my app' }) } } },
        // Dates render in the reader's zone; pin it so the asserted day does not depend on the runner.
        { provide: DATE_PIPE_DEFAULT_OPTIONS, useValue: { timezone: 'UTC' } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
  });

  it('links the main issue', () => {
    const el = answer(known);
    expect(el.querySelector('.known-issues a.main-issue')?.getAttribute('href')).toBe(known.appIssue.url);
  });

  it('lists the bugs with their state, titles as plain text', () => {
    const el = answer(known);
    expect(rows(el, '.known-bugs li')).toEqual([
      '#1 <img src=x> crash open', '#2 hang fixed', '#3 odd not planned', '#4 twice not planned'
    ]);
    expect(el.querySelector('.known-bugs img')).toBeNull();
    const hrefs = Array.from(el.querySelectorAll('.known-bugs a')).map(a => a.getAttribute('href'));
    expect(hrefs).toEqual(known.bugs.slice(0, 3).map(b => b.url));
  });

  it('lists the fixes with their date and release note, linking only to GitHub', () => {
    const el = answer(known);
    expect(rows(el, '.known-fixes li')).toEqual([
      'Fix crash Jun 15, 2026', 'Fix hang in a release', 'Fix odd Jun 16, 2026 in a release'
    ]);
    const hrefs = Array.from(el.querySelectorAll('.known-fixes a')).map(a => a.getAttribute('href'));
    expect(hrefs).toEqual(known.fixes.slice(0, 2).map(f => f.url));
  });

  it('shows the section for any one of the three parts, with no empty lists', () => {
    for (const part of [{ appIssue: known.appIssue }, { bugs: known.bugs }, { fixes: known.fixes }]) {
      const el = answer({ appIssue: null, bugs: [], fixes: [], ...part });
      expect(el.querySelector('.known-issues')).not.toBeNull();
      expect(el.querySelectorAll('.known-issues ul').length).toBe('appIssue' in part ? 0 : 1);
      expect(el.querySelector('.main-issue') !== null).toBe('appIssue' in part);
    }
  });

  it('hides the section when nothing is known', () => {
    const el = answer({ appIssue: null, bugs: [], fixes: [] });
    expect(el.querySelector('.known-issues')).toBeNull();
    expect(el.textContent).not.toContain('known issues');
  });

  it('hides the section quietly on 404 and 503', () => {
    for (const status of [404, 503]) {
      const el = fail(status);
      expect(el.querySelector('.known-issues')).toBeNull();
      expect(el.textContent).not.toContain('Could not load known issues');
      expect(el.querySelector('.software-title')?.textContent).toContain('my app');
    }
  });

  it('says so on other errors and still renders the page', () => {
    const el = fail(500);
    expect(el.textContent).toContain('Could not load known issues');
    expect(el.querySelector('.software-title')?.textContent).toContain('my app');
    expect(el.querySelector('.report')).not.toBeNull();
  });
});
