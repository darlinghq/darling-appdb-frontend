/** Which version the submission refers to: a new one or an existing one. */
export type VersionMode = 'new' | 'existing';

/** Optional report fields; the shape the backend stores. */
export interface ReportDetails {
  darling?: { ref: string };
  failure?: { symbol?: string; framework?: string; signal?: string };
}

/** Everything the wizard has collected; sections not in use are null. */
export interface BundleState {
  /** Existing software (opened from its page); null when adding new software. */
  softwareName: string | null;
  software: { name: string; productLink: string; categories: string[]; cpu: string[]; free: boolean } | null;
  versionMode: VersionMode;
  existingVersionId: string | null;
  version: { version: string; download: string } | null;
  report: { status: string; description: string; darlingRef?: string; failure?: ReportDetails['failure'] } | null;
  screenshots: string[];
  notifyFixes: boolean;
}

/** Body of POST /api/submissions; absent sections are omitted. */
export interface BundlePayload {
  softwareName?: string;
  software?: { name: string; links: Record<string, string>; cpu: string[]; free: boolean; categories: string[] };
  versionId?: string;
  version?: { version: string; download: string };
  report?: { status: string; description: string; screenshots: string[] } & ReportDetails;
  notifyFixes?: boolean;
}

export function buildBundlePayload(state: BundleState): BundlePayload {
  const payload: BundlePayload = {};

  if (state.softwareName) {
    payload.softwareName = state.softwareName;
  } else if (state.software) {
    const s = state.software;
    payload.software = { name: s.name, links: { product: s.productLink.trim() }, cpu: s.cpu, free: s.free, categories: s.categories };
  }

  if (state.versionMode === 'new' && state.version) {
    payload.version = { version: state.version.version, download: state.version.download.trim() };
  } else if (state.versionMode === 'existing' && state.existingVersionId) {
    payload.versionId = state.existingVersionId;
  }

  if (state.report) {
    payload.report = { status: state.report.status, description: state.report.description, screenshots: state.screenshots };
    Object.assign(payload.report, reportDetails(state.report));
    // A platinum app has nothing to fix, so the backend posts nothing for it.
    if (state.report.status !== 'platinum') {
      payload.notifyFixes = state.notifyFixes;
    }
  }

  return payload;
}

/** Trims the inputs and leaves out whatever is empty, including empty objects. */
function reportDetails(report: NonNullable<BundleState['report']>): ReportDetails {
  const details: ReportDetails = {};
  const ref = report.darlingRef?.trim();
  if (ref) {
    details.darling = { ref };
  }
  const failure = Object.entries(report.failure ?? {}).map(([k, v]) => [k, v?.trim()]).filter(([, v]) => v);
  if (failure.length > 0) {
    details.failure = Object.fromEntries(failure);
  }
  return details;
}
