import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { vi } from 'vitest';

import { MAX_REPORT_DESCRIPTION_LENGTH, SubmitWizardComponent } from './submit-wizard.component';
import { MaterialModule } from '../material.module';
import { StatusBadgeComponent } from '../status-badge/status-badge.component';
import { MAX_SCREENSHOTS } from '../screenshot-resize';
import { ScreenshotResizeService } from '../screenshot-resize.service';

const SOFTWARE = { name: 'newapp', productLink: 'https://example.com', categories: ['productivity'], cpu: ['x86-64'], free: true };
const VERSION = { version: '1.1', download: 'https://example.com/1.1.zip' };
const REPORT = { status: 'gold', description: 'works' };

describe('SubmitWizardComponent', () => {
  let http: HttpTestingController;

  function setup(params: Record<string, string> = {}, data: Record<string, unknown> = {}, queryParams: Record<string, string> = {}) {
    TestBed.configureTestingModule({
      imports: [RouterTestingModule, ReactiveFormsModule, MaterialModule],
      declarations: [SubmitWizardComponent, StatusBadgeComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap(params), queryParamMap: convertToParamMap(queryParams), data } } },
        { provide: ScreenshotResizeService, useValue: { resize: vi.fn((f: File) => Promise.resolve(`data:image/jpeg;base64,FAKE-${f.name}`)) } },
      ]
    });
    http = TestBed.inject(HttpTestingController);
    const fixture: ComponentFixture<SubmitWizardComponent> = TestBed.createComponent(SubmitWizardComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance };
  }

  function flushCategories() {
    http.match('/api/category').forEach(r => r.flush({ productivity: { name: { en: 'Productivity' } } }));
  }

  it('new software starts with software, version and report sections, and cannot submit empty', () => {
    const { component } = setup();
    flushCategories();

    expect(component.softwareName).toBeNull();
    expect(component.versionMode()).toBe('new');
    expect(component.reportEnabled()).toBe(true);
    expect(component.canSubmit()).toBe(false);
  });

  it('submits software + version + report + screenshots as ONE request', async () => {
    const { component } = setup();
    flushCategories();
    component.setReportEnabled(true);
    component.form.patchValue({ software: SOFTWARE, version: VERSION, report: REPORT });
    await component.onFilesSelected({ target: { files: [new File(['x'], 'a.png')], value: '' } } as unknown as Event);

    expect(component.canSubmit()).toBe(true);
    component.submit();

    const req = http.expectOne('/api/submissions');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      software: { name: 'newapp', links: { product: 'https://example.com' }, cpu: ['x86-64'], free: true, categories: ['productivity'] },
      version: VERSION,
      report: { ...REPORT, screenshots: ['data:image/jpeg;base64,FAKE-a.png'] },
      notifyFixes: false,
    });
    req.flush({ prUrl: 'https://github.com/x/y/pull/9', prNumber: 9 });
    http.verify();
    expect(component.result()).toEqual({ prUrl: 'https://github.com/x/y/pull/9', prNumber: 9 });
  });

  it('rejects a product page or download URL without http(s):// (database PR check would fail)', () => {
    const { fixture, component } = setup();
    flushCategories();
    component.form.patchValue({ software: { ...SOFTWARE, productLink: 'www.apple.com' }, version: VERSION, report: REPORT });
    component.form.markAllAsTouched();
    fixture.detectChanges();

    expect(component.form.get('software.productLink')?.hasError('badUrl')).toBe(true);
    expect(component.canSubmit()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Enter a full URL starting with http:// or https://');
    component.submit();
    http.expectNone('/api/submissions');

    component.form.patchValue({ software: SOFTWARE, version: { ...VERSION, download: 'transfert.free.fr/wHnlp8e' } });
    expect(component.form.get('version.download')?.hasError('badUrl')).toBe(true);
    expect(component.canSubmit()).toBe(false);

    component.form.patchValue({ version: { ...VERSION, download: 'https:transfert.free.fr/wHnlp8e' } });
    expect(component.canSubmit()).toBe(false);

    component.form.patchValue({ version: VERSION });
    expect(component.canSubmit()).toBe(true);
  });

  it('rejects a blank or too long report description, counting characters like the PR check', () => {
    const { fixture, component } = setup();
    flushCategories();
    const description = component.form.get('report.description')!;
    component.form.patchValue({ software: SOFTWARE, version: VERSION, report: { ...REPORT, description: ' \n' } });
    expect(description.hasError('required')).toBe(true);
    expect(component.canSubmit()).toBe(false);

    description.setValue('x'.repeat(MAX_REPORT_DESCRIPTION_LENGTH + 1));
    description.markAsTouched();
    fixture.detectChanges();
    expect(component.canSubmit()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Description is too long (20001 of at most 20000 characters)');

    // An emoji is one character, though two UTF-16 units.
    description.setValue('\u{1F600}'.repeat(MAX_REPORT_DESCRIPTION_LENGTH));
    fixture.detectChanges();
    expect(component.canSubmit()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('20000 / 20000');
  });

  it('sends product page and download URLs trimmed', () => {
    const { component } = setup();
    flushCategories();
    component.form.patchValue({
      software: { ...SOFTWARE, productLink: '  https://www.apple.com ' },
      version: { ...VERSION, download: ' https://example.com/1.1.zip  ' },
      report: REPORT,
    });
    expect(component.canSubmit()).toBe(true);
    component.submit();

    const body = http.expectOne('/api/submissions').request.body;
    expect(body.software.links).toEqual({ product: 'https://www.apple.com' });
    expect(body.version.download).toBe('https://example.com/1.1.zip');
  });

  it('new software cannot be submitted without a version and a report', () => {
    const { fixture, component } = setup();
    flushCategories();
    component.setReportEnabled(false);
    fixture.detectChanges();

    expect(component.reportRequired()).toBe(true);
    expect(component.reportEnabled()).toBe(true);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('mat-select[formControlName="categories"]')).not.toBeNull();
    expect(el.textContent).not.toContain("Don't add a version");
    const reportBox = Array.from(el.querySelectorAll('mat-checkbox')).find(c => c.textContent?.includes('compatibility report'));
    expect(reportBox?.querySelector('input')?.disabled).toBe(true);

    component.form.patchValue({ software: SOFTWARE });
    expect(component.canSubmit()).toBe(false);
    component.form.patchValue({ version: VERSION });
    expect(component.canSubmit()).toBe(false);
    component.form.patchValue({ report: REPORT });
    expect(component.canSubmit()).toBe(true);
  });

  it('existing software may add a version without a report', () => {
    const { component } = setup({ name: 'pearcalc' }, { versionMode: 'new' });
    http.expectOne('/api/software/pearcalc').flush({ name: 'pearcalc', links: {}, cpu: [], free: true, categories: [], lastVersion: null });

    expect(component.reportRequired()).toBe(false);
    component.setReportEnabled(true);
    component.setReportEnabled(false);
    expect(component.reportEnabled()).toBe(false);
  });

  it('opened from a software page: existing software, new version', () => {
    const { component } = setup({ name: 'pearcalc' }, { versionMode: 'new' });
    http.expectOne('/api/software/pearcalc').flush({ name: 'pearcalc', links: {}, cpu: [], free: true, categories: [], lastVersion: { version: '1.0', download: '', issues: [], lastReport: null } });
    component.form.patchValue({ version: VERSION });

    expect(component.softwareName).toBe('pearcalc');
    expect(component.canSubmit()).toBe(true);
    component.submit();

    expect(http.expectOne('/api/submissions').request.body).toEqual({ softwareName: 'pearcalc', version: VERSION });
  });

  it('opened from the report link: existing version, report required', () => {
    const { component } = setup({ name: 'pearcalc', version: '1.0' });

    expect(component.versionMode()).toBe('existing');
    expect(component.reportEnabled()).toBe(true);
    expect(component.canSubmit()).toBe(false);

    component.form.patchValue({ report: REPORT });
    expect(component.canSubmit()).toBe(true);
    component.submit();

    expect(http.expectOne('/api/submissions').request.body).toEqual({
      softwareName: 'pearcalc', versionId: '1.0', report: { ...REPORT, screenshots: [] }, notifyFixes: false,
    });
  });

  it('sends the tested Darling build and crash details', () => {
    const { component } = setup({ name: 'pearcalc', version: '1.0' });
    component.form.patchValue({
      report: { ...REPORT, darlingRef: 'v0.1.2', failure: { symbol: '_foo', framework: 'libfoo.dylib', signal: 'SIGTRAP' } },
    });
    component.submit();

    expect(http.expectOne('/api/submissions').request.body.report).toEqual({
      ...REPORT, screenshots: [],
      darling: { ref: 'v0.1.2' },
      failure: { symbol: '_foo', framework: 'libfoo.dylib', signal: 'SIGTRAP' },
    });
  });

  it('rejects a malformed Darling build or crash detail with a pattern error', () => {
    const { fixture, component } = setup({ name: 'pearcalc', version: '1.0' });
    component.form.patchValue({ report: REPORT });
    const invalid: [string, string][] = [
      ['report.darlingRef', 'ABC1234'],
      ['report.darlingRef', 'abc123'],
      ['report.darlingRef', 'a'.repeat(41)],
      ['report.darlingRef', 'v1.2'],
      ['report.darlingRef', 'v12345.0.0'],
      ['report.darlingRef', 'v1.0.12345678901'],
      ['report.failure.symbol', 'a  b'],
      ['report.failure.symbol', 'caf\u00e9'],
      ['report.failure.framework', 'App  Kit'],
      ['report.failure.symbol', 'a`b'],
      ['report.failure.symbol', 'a\u0007b'],
      ['report.failure.symbol', 'a'.repeat(301)],
      ['report.failure.framework', 'Frameworks/AppKit'],
      ['report.failure.framework', '-AppKit'],
      ['report.failure.framework', 'a'.repeat(101)],
    ];
    for (const [path, value] of invalid) {
      const control = component.form.get(path)!;
      control.setValue(value);
      expect(component.canSubmit(), `${path}=${value}`).toBe(false);
      control.setValue('');
    }
    const valid: [string, string][] = [
      ['report.darlingRef', ' abc1234 '],
      ['report.darlingRef', 'a'.repeat(40)],
      ['report.darlingRef', 'v1234.0.1234567890'],
      ['report.failure.symbol', ' -[NSFoo bar] '],
      ['report.failure.symbol', 'a'.repeat(300)],
      ['report.failure.framework', ' Google Chrome Framework '],
      ['report.failure.framework', 'a'.repeat(100)],
    ];
    for (const [path, value] of valid) {
      component.form.get(path)!.setValue(value);
      expect(component.canSubmit(), `${path}=${value}`).toBe(true);
      component.form.get(path)!.setValue('');
    }

    component.form.get('report.darlingRef')!.setValue('nope');
    component.form.markAllAsTouched();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Enter a commit hash');
  });

  it('hides crash details for a platinum report and neither sends nor validates them', () => {
    const { fixture, component } = setup({ name: 'pearcalc', version: '1.0' });
    const details = () => (fixture.nativeElement as HTMLElement).querySelector('details');
    component.form.patchValue({ report: REPORT });
    fixture.detectChanges();
    expect(details()?.textContent).toContain('Crash details');
    expect(details()?.open).toBe(false);

    component.form.patchValue({ report: { failure: { framework: 'bad/name', signal: 'SIGSEGV' } } });
    component.form.patchValue({ report: { status: 'platinum' } });
    fixture.detectChanges();
    expect(details()).toBeNull();
    expect(component.canSubmit()).toBe(true);

    component.setReportEnabled(true);
    component.submit();
    expect(http.expectOne('/api/submissions').request.body.report).toEqual({ ...REPORT, status: 'platinum', screenshots: [] });
  });

  it('leaves no hidden crash detail error behind after a platinum round trip', () => {
    const { component } = setup({ name: 'pearcalc', version: '1.0' });
    component.form.patchValue({ report: REPORT });
    component.form.patchValue({ report: { failure: { framework: 'bad/name', signal: 'SIGSEGV' } } });
    component.form.patchValue({ report: { status: 'platinum' } });
    component.form.patchValue({ report: { status: 'bronze' } });

    expect(component.canSubmit()).toBe(true);
    expect(component.form.get('report.failure')!.value).toEqual({ symbol: '', framework: '', signal: '' });
  });

  it('does not let crash details of a switched-off report block a version submission', () => {
    const { component } = setup({ name: 'pearcalc' }, { versionMode: 'new' });
    http.expectOne('/api/software/pearcalc').flush({ name: 'pearcalc', links: {}, cpu: [], free: true, categories: [], lastVersion: null });
    component.form.patchValue({ version: VERSION });
    component.setReportEnabled(true);
    component.form.patchValue({ report: { failure: { framework: 'bad/name' } } });

    component.setReportEnabled(false);

    expect(component.canSubmit()).toBe(true);
  });

  it('keeps the crash details open while they are invalid', () => {
    const { fixture, component } = setup({ name: 'pearcalc' }, { versionMode: 'new' });
    http.expectOne('/api/software/pearcalc').flush({ name: 'pearcalc', links: {}, cpu: [], free: true, categories: [], lastVersion: null });
    const details = () => (fixture.nativeElement as HTMLElement).querySelector('details')!;
    const toggleTo = (open: boolean) => {
      details().open = open;
      details().dispatchEvent(new Event('toggle'));
      fixture.detectChanges();
    };
    component.setReportEnabled(true);
    component.form.patchValue({ report: { failure: { framework: 'bad/name' } } });
    component.form.get('report.failure.framework')!.markAsTouched();

    component.setReportEnabled(false);
    fixture.detectChanges();
    component.setReportEnabled(true);
    fixture.detectChanges();

    expect(details().open).toBe(true);
    expect(details().textContent).toContain('Enter the file name only');
    toggleTo(false);
    expect(details().open).toBe(true);

    component.form.patchValue({ report: { failure: { framework: 'AppKit' } } });
    fixture.detectChanges();
    expect(details().open).toBe(true);
    toggleTo(false);
    expect(details().open).toBe(false);
  });

  it('opens a closed crash section when the server rejects one of its fields', () => {
    const { fixture, component } = setup({ name: 'pearcalc', version: '1.0' });
    const details = () => (fixture.nativeElement as HTMLElement).querySelector('details')!;
    const toggleTo = (open: boolean) => {
      details().open = open;
      details().dispatchEvent(new Event('toggle'));
      fixture.detectChanges();
    };
    component.form.patchValue({ report: { ...REPORT, failure: { symbol: '_foo' } } });
    toggleTo(true);
    toggleTo(false);
    component.submit();

    http.expectOne('/api/submissions').flush({ 'report.failure.symbol': 'bad symbol' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();

    expect(details().open).toBe(true);
    expect(details().textContent).toContain('bad symbol');
    toggleTo(false);
    expect(details().open).toBe(true);
  });

  it('lets the subscript of the new fields grow with its text', () => {
    const { fixture } = setup({ name: 'pearcalc', version: '1.0' });
    const el = fixture.nativeElement as HTMLElement;
    for (const control of ['darlingRef', 'symbol', 'framework', 'signal']) {
      const field = el.querySelector(`[formControlName="${control}"]`)!.closest('mat-form-field')!;
      expect(field.querySelector('.mat-mdc-form-field-subscript-dynamic-size'), control).not.toBeNull();
    }
  });

  it('shows the server errors for the Darling build and crash details', () => {
    const { fixture, component } = setup({ name: 'pearcalc', version: '1.0' });
    component.form.patchValue({ report: REPORT });
    component.submit();

    http.expectOne('/api/submissions').flush(
      {
        'report.darling.ref': 'bad ref', 'report.failure.symbol': 'bad symbol',
        'report.failure.framework': 'bad framework', 'report.failure.signal': 'bad signal',
      },
      { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    for (const [control, message] of [['darlingRef', 'bad ref'], ['symbol', 'bad symbol'], ['framework', 'bad framework'], ['signal', 'bad signal']]) {
      const field = el.querySelector(`[formControlName="${control}"]`)!;
      const error = Array.from(el.querySelectorAll('[role="alert"]')).find(e => e.textContent?.trim() === message);
      expect(error?.id, control).toBeTruthy();
      expect(field.getAttribute('aria-describedby')?.split(' '), control).toContain(error!.id);
    }
  });

  it('leaves fix notifications off, says the report is posted publicly, and sends the opt-in when checked', () => {
    const { fixture, component } = setup({ name: 'pearcalc', version: '1.0' });
    const box = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('mat-checkbox'))
      .find(c => c.textContent?.includes('Notify me about fixes'));
    expect(box?.textContent).toContain('posted publicly to a GitHub issue under my account');
    const input = box!.querySelector('input')!;
    expect(input.checked).toBe(false);

    input.click();
    component.form.patchValue({ report: REPORT });
    component.submit();

    expect(http.expectOne('/api/submissions').request.body.notifyFixes).toBe(true);
  });

  it('offers no fix notification for a platinum report', () => {
    const { fixture, component } = setup({ name: 'pearcalc', version: '1.0' });
    component.form.patchValue({ report: { ...REPORT, status: 'platinum' } });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Notify me about fixes');
    component.submit();

    expect('notifyFixes' in http.expectOne('/api/submissions').request.body).toBe(false);
  });

  it('puts the server validation errors, with their section prefixes, into serverErrors', () => {
    const { component } = setup();
    flushCategories();
    component.form.patchValue({ software: SOFTWARE, version: VERSION, report: REPORT });
    component.submit();

    http.expectOne('/api/submissions').flush(
      { 'software.name': 'software with this name already exists' },
      { status: 400, statusText: 'Bad Request' });

    expect(component.serverErrors()['software.name']).toContain('already exists');
    expect(component.submitting()).toBe(false);
    expect(component.result()).toBeNull();
  });

  it('cannot submit "existing version" when the software has no version to refer to', () => {
    const { component } = setup({ name: 'pearcalc' }, { versionMode: 'new' });
    http.expectOne('/api/software/pearcalc').flush({ name: 'pearcalc', links: {}, cpu: [], free: true, categories: [], lastVersion: null });

    component.setVersionMode('existing');
    component.form.patchValue({ report: REPORT });

    expect(component.existingVersionOption()).toBeNull();
    expect(component.canSubmit()).toBe(false);
  });

  it('rejects more than the maximum number of screenshots', async () => {
    const { component } = setup({ name: 'pearcalc', version: '1.0' });
    const files = Array.from({ length: MAX_SCREENSHOTS + 1 }, (_, i) => new File(['x'], `s${i}.png`));

    await component.onFilesSelected({ target: { files, value: '' } } as unknown as Event);

    expect(component.screenshots().length).toBe(MAX_SCREENSHOTS);
    expect(component.screenshotError()).toContain(`${MAX_SCREENSHOTS}`);
  });

  it('pre-fills software fields from query params when launched from wishlist', () => {
    const { component } = setup({}, {}, { name: 'Figma', productLink: 'https://figma.com' });
    flushCategories();

    expect(component.form.get('software.name')?.value).toBe('Figma');
    expect(component.form.get('software.productLink')?.value).toBe('https://figma.com');
  });

  it('asks whether a version-like part belongs in the software name', () => {
    const { fixture, component } = setup();
    flushCategories();
    const warning = () => (fixture.nativeElement as HTMLElement).querySelector('.version-warning');

    component.form.patchValue({ software: { name: 'PearCalc' } });
    fixture.detectChanges();
    expect(warning()).toBeNull();

    component.form.patchValue({ software: { name: 'PearCalc v3' } });
    fixture.detectChanges();
    expect(warning()?.textContent).toContain('"v3"');
    expect(component.form.get('software.name')!.valid).toBe(true);
  });
});
