import { buildBundlePayload, BundleState } from './bundle-payload';

const software = { name: 'newapp', productLink: 'https://example.com', categories: ['productivity'], cpu: ['x86-64'], free: true };
const version = { version: '1.1', download: 'https://example.com/1.1.zip' };
const report = { status: 'gold', description: 'works' };

function state(over: Partial<BundleState>): BundleState {
  return {
    softwareName: null, software: null,
    versionMode: 'new', existingVersionId: null, version: null,
    report: null, screenshots: [], notifyFixes: true,
    ...over,
  };
}

describe('buildBundlePayload', () => {
  it('builds new software + new version + report with screenshots', () => {
    const payload = buildBundlePayload(state({
      software, versionMode: 'new', version, report, screenshots: ['data:image/png;base64,AAA'],
    }));

    expect(payload).toEqual({
      software: { name: 'newapp', links: { product: 'https://example.com' }, cpu: ['x86-64'], free: true, categories: ['productivity'] },
      version: { version: '1.1', download: 'https://example.com/1.1.zip' },
      report: { status: 'gold', description: 'works', screenshots: ['data:image/png;base64,AAA'] },
      notifyFixes: true,
    });
  });

  it('builds a new version for existing software', () => {
    const payload = buildBundlePayload(state({ softwareName: 'pearcalc', versionMode: 'new', version }));

    expect(payload).toEqual({ softwareName: 'pearcalc', version: { version: '1.1', download: 'https://example.com/1.1.zip' } });
  });

  it('builds a report for an existing version of existing software', () => {
    const payload = buildBundlePayload(state({
      softwareName: 'pearcalc', versionMode: 'existing', existingVersionId: '1.0', report,
    }));

    expect(payload).toEqual({
      softwareName: 'pearcalc', versionId: '1.0',
      report: { status: 'gold', description: 'works', screenshots: [] },
      notifyFixes: true,
    });
  });

  it('sends the tested Darling build and crash details, trimmed', () => {
    const payload = buildBundlePayload(state({
      softwareName: 'pearcalc', versionMode: 'existing', existingVersionId: '1.0',
      report: {
        ...report,
        darlingRef: ' abc1234 ',
        failure: { symbol: ' _OBJC_CLASS_$_NSFoo ', framework: ' AppKit ', signal: 'SIGSEGV' },
      },
    }));

    expect(payload.report).toEqual({
      ...report, screenshots: [],
      darling: { ref: 'abc1234' },
      failure: { symbol: '_OBJC_CLASS_$_NSFoo', framework: 'AppKit', signal: 'SIGSEGV' },
    });
  });

  it('omits empty Darling and crash fields, and empty objects', () => {
    const payload = buildBundlePayload(state({
      softwareName: 'pearcalc', versionMode: 'existing', existingVersionId: '1.0',
      report: { ...report, darlingRef: '  ', failure: { symbol: '', framework: ' ', signal: '' } },
    }));

    expect(payload.report).toEqual({ ...report, screenshots: [] });
  });

  it('sends only the crash details that are filled in', () => {
    const payload = buildBundlePayload(state({
      softwareName: 'pearcalc', versionMode: 'existing', existingVersionId: '1.0',
      report: { ...report, failure: { symbol: '', framework: '', signal: 'SIGABRT' } },
    }));

    expect(payload.report).toEqual({ ...report, screenshots: [], failure: { signal: 'SIGABRT' } });
  });

  it('sends an opt-out of fix notifications with a report', () => {
    const payload = buildBundlePayload(state({ softwareName: 'pearcalc', versionMode: 'existing', existingVersionId: '1.0', report, notifyFixes: false }));

    expect(payload.notifyFixes).toBe(false);
  });

  it('omits notifyFixes without a report', () => {
    const payload = buildBundlePayload(state({ softwareName: 'pearcalc', versionMode: 'new', version }));

    expect('notifyFixes' in payload).toBe(false);
  });

  it('sends notifyFixes for a non-platinum status other than gold', () => {
    const payload = buildBundlePayload(state({
      softwareName: 'pearcalc', versionMode: 'existing', existingVersionId: '1.0', report: { ...report, status: 'bronze' },
    }));

    expect(payload.notifyFixes).toBe(true);
  });

  it('omits notifyFixes for a platinum report', () => {
    const payload = buildBundlePayload(state({
      softwareName: 'pearcalc', versionMode: 'existing', existingVersionId: '1.0', report: { ...report, status: 'platinum' },
    }));

    expect('notifyFixes' in payload).toBe(false);
  });

  it('ignores a stale new version when the mode is existing', () => {
    const payload = buildBundlePayload(state({ softwareName: 'pearcalc', versionMode: 'existing', version, existingVersionId: '1.0', report }));

    expect(payload.version).toBeUndefined();
    expect(payload.versionId).toBe('1.0');
  });

  it('ignores a stale existing version id when the mode is new', () => {
    const payload = buildBundlePayload(state({ software, versionMode: 'new', version, existingVersionId: '9', report }));

    expect(payload.versionId).toBeUndefined();
    expect(payload.version).toEqual(version);
  });
});
