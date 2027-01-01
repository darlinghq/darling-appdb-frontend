import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReportBylineComponent } from './report-byline.component';
import { DarlingBuild, ReportFailure, RetestFix, Submitter } from '../software.service';

describe('ReportBylineComponent', () => {
  let fixture: ComponentFixture<ReportBylineComponent>;

  function render(submitter?: Submitter, submittedAt?: string, commit?: string, commitUrl?: string): HTMLElement {
    fixture = TestBed.createComponent(ReportBylineComponent);
    fixture.componentRef.setInput('submitter', submitter);
    fixture.componentRef.setInput('submittedAt', submittedAt);
    fixture.componentRef.setInput('commit', commit);
    fixture.componentRef.setInput('commitUrl', commitUrl);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ declarations: [ReportBylineComponent] });
  });

  it('links a known login to its GitHub profile', () => {
    const el = render({ name: 'Octo', login: 'octocat' });
    const a = el.querySelector('a')!;
    expect(a.getAttribute('href')).toBe('https://github.com/octocat');
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toContain('noopener');
    expect(a.textContent).toContain('@octocat');
  });

  it('shows the name unlinked when there is no login', () => {
    const el = render({ name: 'Bob' });
    expect(el.querySelector('a')).toBeNull();
    expect(el.textContent).toContain('Bob');
  });

  it('never links a login that is not a valid GitHub login', () => {
    for (const login of ['../evil', 'a b', '-lead', 'x'.repeat(40)]) {
      const el = render({ name: 'Mallory', login });
      expect(el.querySelector('a')).toBeNull();
      expect(el.textContent).toContain('Mallory');
    }
  });

  it('shows the submission date', () => {
    const el = render({ name: 'Bob' }, '2026-06-01T10:00:00Z');
    expect(el.textContent).toContain('2026');
  });

  it('renders nothing without a submitter or a date', () => {
    expect(render().textContent?.trim()).toBe('');
  });

  const SHA = '0123456789abcdef0123456789abcdef01234567';
  const URL = 'https://github.com/darlinghq/darling-appdb-database/commit/' + SHA;

  it('shows a short commit hash linking to the commit, even with nothing else', () => {
    const el = render(undefined, undefined, SHA, URL);
    const a = el.querySelector('a.commit-link')!;
    expect(a.textContent?.trim()).toBe('0123456');
    expect(a.getAttribute('href')).toBe(URL);
    expect(a.getAttribute('rel')).toContain('noopener');
  });

  it('shows the hash as plain text when there is no commit URL', () => {
    const el = render({ name: 'Bob' }, undefined, SHA, undefined);
    expect(el.querySelector('a.commit-link')).toBeNull();
    expect(el.textContent).toContain('0123456');
  });

  function renderTest(inputs: { darling?: DarlingBuild; failure?: ReportFailure; retestFixes?: RetestFix[] }): HTMLElement {
    fixture = TestBed.createComponent(ReportBylineComponent);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const text = (el: HTMLElement) => el.textContent!.replace(/\s+/g, ' ').trim();

  it('shows the short hash of the tested build, even with nothing else', () => {
    expect(text(renderTest({ darling: { ref: SHA } }))).toBe('Tested on 0123456');
  });

  it('shows a release tag as it is, and says when the build had unmerged changes', () => {
    expect(text(renderTest({ darling: { ref: 'v0.1.20260101', modified: true } })))
      .toBe('Tested on v0.1.20260101 (with unmerged changes)');
  });

  it('shows the failure details that are present', () => {
    const el = renderTest({ failure: { symbol: '_OBJC_CLASS_$_NSFoo', framework: 'AppKit', signal: 'SIGABRT' } });
    expect(el.querySelector('.failure code')?.textContent).toBe('_OBJC_CLASS_$_NSFoo');
    expect(text(el)).toContain('Framework: AppKit');
    expect(text(el)).toContain('Signal: SIGABRT');

    expect(text(renderTest({ failure: { signal: 'SIGSEGV' } }))).toBe('Signal: SIGSEGV');
  });

  it('suggests a retest and links the fixes on GitHub', () => {
    const url = 'https://github.com/darlinghq/darling/pull/1';
    const el = renderTest({ retestFixes: [{ ref: 'darlinghq/darling#1', url }] });
    expect(el.querySelector('.retest-badge')?.textContent).toBe('Retest suggested');
    const a = el.querySelector('.retest a')!;
    expect(a.getAttribute('href')).toBe(url);
    expect(a.getAttribute('rel')).toContain('noopener');
    expect(a.textContent).toBe('darlinghq/darling#1');
  });

  it('names but never links a fix outside github.com', () => {
    for (const url of ['javascript:alert(1)', 'https://evil.example.com/x', 'https://github.com.evil.example/x']) {
      const el = renderTest({ retestFixes: [{ ref: 'darlinghq/darling#2', url }] });
      expect(el.querySelector('a')).toBeNull();
      expect(text(el)).toContain('darlinghq/darling#2');
    }
  });

  it('suggests no retest for an empty list, and shows nothing for an older backend', () => {
    expect(text(renderTest({ retestFixes: [] }))).toBe('');
    const el = render({ name: 'Bob' });
    expect(el.querySelector('.detail')).toBeNull();
  });

  it('refuses malformed hashes and non-GitHub commit URLs', () => {
    let el = render({ name: 'Bob' }, undefined, 'not-a-hash!', URL);
    expect(el.textContent).not.toContain('not-a-h');
    expect(el.querySelector('a.commit-link')).toBeNull();
    el = render({ name: 'Bob' }, undefined, SHA, 'javascript:alert(1)');
    expect(el.querySelector('a.commit-link')).toBeNull();
    el = render({ name: 'Bob' }, undefined, SHA, 'https://evil.example.com/x');
    expect(el.querySelector('a.commit-link')).toBeNull();
  });
});
