import { Component, OnInit, ChangeDetectionStrategy, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AbstractControl, FormBuilder, FormGroup, ValidationErrors as FormErrors, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatSnackBar } from '@angular/material/snack-bar';
import { SubmissionService, SubmissionResult, ValidationErrors } from '../submission.service';
import { CategoryService, Category, CPU_ARCHITECTURES, REPORT_STATUSES } from '../category.service';
import { SoftwareService } from '../software.service';
import { MAX_SCREENSHOTS } from '../screenshot-resize';
import { ScreenshotResizeService } from '../screenshot-resize.service';
import { buildBundlePayload, VersionMode } from '../bundle-payload';
import { findVersionInName } from '../version-in-name';
import { httpUrlValidator } from '../http-url';

/** Server error keys that describe the submission as a whole, not one field. */
// Keep in sync with maxSoftwareNameLength / maxVersionLength in the backend (validation.go).
export const MAX_SOFTWARE_NAME_LENGTH = 100;
export const MAX_VERSION_LENGTH = 50;
// Keep in sync with maxReportDescriptionLength in the backend (validation.go)
// and MAX_DESCRIPTION in the database repo's PR check (validate_pr.py).
export const MAX_REPORT_DESCRIPTION_LENGTH = 20000;

/** Length in characters as the servers count them; an emoji is 1, not 2 as in String.length. */
function characterCount(text: string): number {
  return Array.from(text).length;
}

/** Required (whitespace-only counts as empty) and at most MAX_REPORT_DESCRIPTION_LENGTH characters. */
function reportDescriptionValidator(control: AbstractControl): FormErrors | null {
  const text = String(control.value ?? '');
  if (text.trim() === '') {
    return { required: true };
  }
  return characterCount(text) > MAX_REPORT_DESCRIPTION_LENGTH ? { tooLong: true } : null;
}

// Mirrors the report.darling / report.failure rules in darling-appdb-database (validate_pr.py);
// the server is the authority. The outer \s* is what the payload trims.
const DARLING_REF_PATTERN = /^\s*([0-9a-f]{7,40}|v[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,10})?\s*$/;
// Printable ASCII (no backtick in symbols) with single inner spaces.
const SYMBOL_PATTERN = /^\s*([\x21-\x5f\x61-\x7e]+( [\x21-\x5f\x61-\x7e]+)*)?\s*$/;
const FRAMEWORK_PATTERN = /^\s*([A-Za-z0-9][A-Za-z0-9._+-]*( [A-Za-z0-9._+-]+)*)?\s*$/;
export const MAX_SYMBOL_LENGTH = 300;
export const MAX_FRAMEWORK_LENGTH = 100;
const FAILURE_SIGNALS = ['SIGABRT', 'SIGBUS', 'SIGFPE', 'SIGILL', 'SIGKILL', 'SIGSEGV', 'SIGSYS', 'SIGTRAP'];

const GENERAL_ERROR_KEYS = ['submission', 'software', 'softwareName', 'version', 'versionId', 'report'];

/**
 * One form for adding software, a version and a compatibility report. Whatever
 * is filled in becomes a single pull request, so contributors do not have to
 * wait for a merge between steps.
 *
 * Reached at /submit (new software) or from a software page (existing
 * software; `version` route param = report on that existing version).
 * New software always comes with a new version and a report: an entry
 * nobody has tested tells readers nothing.
 */
@Component({
  selector: 'app-submit-wizard',
  templateUrl: './submit-wizard.component.html',
  styleUrls: ['./submit-wizard.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false
})
export class SubmitWizardComponent implements OnInit {
  /** Existing software this submission is for; null when adding new software. */
  readonly softwareName: string | null;

  form: FormGroup;
  readonly versionMode = signal<VersionMode>('new');
  readonly reportEnabled = signal(false);
  readonly existingVersionId = signal<string | null>(null);
  readonly lastVersion = signal<string | null>(null);

  readonly submitting = signal(false);
  readonly result = signal<SubmissionResult | null>(null);
  readonly serverErrors = signal<ValidationErrors>({});
  readonly categories = signal<Category[] | null>(null);
  readonly screenshots = signal<string[]>([]);
  readonly screenshotError = signal<string | null>(null);
  readonly notifyFixes = signal(false);

  readonly cpuArchitectures = CPU_ARCHITECTURES;
  readonly statuses = REPORT_STATUSES;
  readonly maxScreenshots = MAX_SCREENSHOTS;
  readonly maxSoftwareNameLength = MAX_SOFTWARE_NAME_LENGTH;
  readonly maxVersionLength = MAX_VERSION_LENGTH;
  readonly maxReportDescriptionLength = MAX_REPORT_DESCRIPTION_LENGTH;
  readonly versionInName = findVersionInName;
  readonly failureSignals = FAILURE_SIGNALS;
  readonly maxSymbolLength = MAX_SYMBOL_LENGTH;
  readonly maxFrameworkLength = MAX_FRAMEWORK_LENGTH;

  constructor(
    route: ActivatedRoute,
    private fb: FormBuilder,
    private submissionService: SubmissionService,
    private categoryService: CategoryService,
    private softwareService: SoftwareService,
    private snackBar: MatSnackBar,
    private screenshotResize: ScreenshotResizeService
  ) {
    // Read once; no in-app navigation re-enters this component with different
    // params without destroying it first.
    const params = route.snapshot.paramMap;
    this.softwareName = params.get('name');
    const presetVersion = params.get('version');

    this.form = this.fb.group({
      software: this.fb.group({
        name: ['', [Validators.required, Validators.maxLength(MAX_SOFTWARE_NAME_LENGTH)]],
        productLink: ['', [Validators.required, httpUrlValidator]],
        categories: [[] as string[], Validators.required],
        cpu: [['x86-64'] as string[], Validators.required],
        free: [true],
      }),
      version: this.fb.group({
        version: ['', [Validators.required, Validators.maxLength(MAX_VERSION_LENGTH)]],
        download: ['', [Validators.required, httpUrlValidator]],
      }),
      report: this.fb.group({
        status: ['', Validators.required],
        description: ['', [Validators.required, reportDescriptionValidator]],
        darlingRef: ['', Validators.pattern(DARLING_REF_PATTERN)],
        failure: this.fb.nonNullable.group({
          symbol: ['', Validators.pattern(SYMBOL_PATTERN)],
          framework: ['', Validators.pattern(FRAMEWORK_PATTERN)],
          signal: [''],
        }),
      }),
    });

    if (presetVersion) {
      this.existingVersionId.set(presetVersion);
      this.versionMode.set('existing');
      this.reportEnabled.set(true);
    } else {
      // ?name= and ?productLink= come from "Submit to AppDB" on a wishlist entry.
      if (!this.softwareName) {
        const query = route.snapshot.queryParamMap;
        this.form.patchValue({
          software: { name: query.get('name') ?? '', productLink: query.get('productLink') ?? '' }
        });
      }
      this.versionMode.set((route.snapshot.data?.['versionMode'] as VersionMode | undefined) ?? 'new');
      this.reportEnabled.set(this.reportRequired());
    }
    this.syncGroups();
    this.form.get('report.status')!.valueChanges.subscribe(() => this.syncFailureGroup());
  }

  ngOnInit() {
    if (!this.softwareName) {
      this.categoryService.getCategories().subscribe(v => this.categories.set(v));
    } else if (!this.existingVersionId()) {
      this.softwareService.getSoftware(this.softwareName).subscribe({
        next: sw => this.lastVersion.set(sw.lastVersion ? (sw.lastVersion.id ?? sw.lastVersion.version) : null),
        error: () => { /* the server rejects an unknown software on submit */ },
      });
    }
  }

  /** The existing version this software offers to report on, if any. */
  existingVersionOption(): string | null {
    return this.softwareName ? (this.existingVersionId() ?? this.lastVersion()) : null;
  }

  /**
   * True when the report cannot be switched off: new software must be
   * reported on, and an existing version has nothing else to submit.
   */
  reportRequired(): boolean {
    return this.softwareName === null || this.versionMode() === 'existing';
  }

  setVersionMode(mode: VersionMode) {
    this.versionMode.set(mode);
    if (mode === 'existing') {
      this.existingVersionId.set(this.existingVersionOption());
    }
    this.reportEnabled.set(this.reportEnabled() || this.reportRequired());
    this.syncGroups();
  }

  setReportEnabled(on: boolean) {
    this.reportEnabled.set(on || this.reportRequired());
    this.syncGroups();
  }

  /** Disabled groups are ignored by form validity, so only sections in use must be valid. */
  private syncGroups() {
    this.toggle('software', this.softwareName === null);
    this.toggle('version', this.versionMode() === 'new');
    this.toggle('report', this.reportEnabled());
    this.syncFailureGroup();
  }

  /**
   * A platinum app did not fail: its crash details are cleared, so no error can
   * come back hidden in the collapsed section, and are neither validated nor sent.
   */
  private syncFailureGroup() {
    const platinum = this.form.get('report.status')!.value === 'platinum';
    if (platinum) {
      this.form.get('report.failure')!.reset(undefined, { emitEvent: false });
    }
    this.toggle('report.failure', this.reportEnabled() && !platinum);
  }

  private toggle(name: string, enabled: boolean) {
    const group = this.form.get(name)!;
    if (enabled) {
      group.enable({ emitEvent: false });
    } else {
      group.disable({ emitEvent: false });
    }
    this.form.updateValueAndValidity({ emitEvent: false });
  }

  reportDescriptionLength(): number {
    return characterCount(this.form.get('report.description')?.value ?? '');
  }

  canSubmit(): boolean {
    // 'existing' needs a version to refer to. Otherwise something is always
    // submitted: a new version, or the report that an existing version forces.
    const versionOk = this.versionMode() !== 'existing' || !!this.existingVersionId();
    return !this.submitting() && this.form.valid && versionOk;
  }

  generalErrors(): string[] {
    const errors = this.serverErrors();
    return GENERAL_ERROR_KEYS.map(k => errors[k]).filter(m => !!m);
  }

  async onFilesSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';

    this.screenshotError.set(null);

    const remaining = this.maxScreenshots - this.screenshots().length;
    if (files.length > remaining) {
      this.screenshotError.set(`You can attach at most ${this.maxScreenshots} screenshots.`);
    }

    for (const file of files.slice(0, remaining)) {
      try {
        const dataUrl = await this.screenshotResize.resize(file);
        this.screenshots.update(s => [...s, dataUrl]);
      } catch {
        this.screenshotError.set(`Could not process "${file.name}" as an image.`);
      }
    }
  }

  removeScreenshot(index: number) {
    this.screenshots.update(s => s.filter((_, i) => i !== index));
  }

  submit() {
    if (!this.canSubmit()) {
      return;
    }

    this.submitting.set(true);
    this.serverErrors.set({});

    const mode = this.versionMode();
    const payload = buildBundlePayload({
      softwareName: this.softwareName,
      software: this.softwareName === null ? this.form.get('software')!.value : null,
      versionMode: mode,
      existingVersionId: this.existingVersionId(),
      version: mode === 'new' ? this.form.get('version')!.value : null,
      report: this.reportEnabled() ? this.form.get('report')!.value : null,
      screenshots: this.reportEnabled() ? this.screenshots() : [],
      notifyFixes: this.notifyFixes(),
    });

    this.submissionService.submitBundle(payload).subscribe({
      next: (result) => {
        this.submitting.set(false);
        this.result.set(result);
        this.snackBar.open('Submitted! Opened PR #' + result.prNumber, 'Dismiss', { duration: 5000 });
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        if (err.status === 400 && err.error && typeof err.error === 'object') {
          this.serverErrors.set(err.error);
        } else {
          this.snackBar.open(err.error?.message || 'Submission failed', 'Dismiss', { duration: 5000 });
        }
      }
    });
  }
}
