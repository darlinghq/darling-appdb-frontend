import { Component, OnInit, ChangeDetectionStrategy, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { ScreenshotLightboxComponent } from '../screenshot-lightbox/screenshot-lightbox.component';
import { CategoryService } from '../category.service';
import { SoftwareService, SoftwareDetail, KnownIssues, KnownBug } from '../software.service';
import { githubUrl } from '../http-url';

@Component({
  selector: 'app-software-detail',
  templateUrl: './software-detail.component.html',
  styleUrls: ['./software-detail.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false
})
export class SoftwareDetailComponent implements OnInit {
  softwareName: string = '';
  readonly software = signal<SoftwareDetail | null>(null);
  /** Category id -> display name; ids fall back to themselves until/unless this loads. */
  readonly categoryNames = signal<Record<string, string>>({});
  /** Category id -> icon URL, for the categories that have one. */
  readonly categoryIcons = signal<Record<string, string>>({});
  readonly notFound = signal(false);
  /** Null until loaded, and when there is nothing to show. */
  readonly knownIssues = signal<KnownIssues | null>(null);
  readonly knownIssuesFailed = signal(false);
  readonly githubUrl = githubUrl;

  constructor(private route: ActivatedRoute, private softwareService: SoftwareService, private dialog: MatDialog, private categoryService: CategoryService) { }

  /**
   * Links other than "product": that one is the software's website and gets its
   * own "Website" button in the header, next to "Download" (the latest version's
   * download URL, a different thing).
   */
  extraLinks(software: SoftwareDetail): { key: string; url: string }[] {
    return Object.entries(software.links ?? {})
      .filter(([key, url]) => key !== 'product' && !!url)
      .map(([key, url]) => ({ key, url }));
  }

  /**
   * The history is how older versions, and older reports of a version, are
   * reached: show it when there is anything beyond the newest report.
   */
  showHistory(software: SoftwareDetail): boolean {
    const versions = software.versions ?? [];
    return versions.length > 1 || versions.some(v => v.reportCount > 1);
  }

  bugState(bug: KnownBug): string {
    if (bug.state === 'open') { return 'open'; }
    return bug.stateReason === 'not_planned' || bug.stateReason === 'duplicate' ? 'not planned' : 'fixed';
  }

  private loadKnownIssues() {
    this.softwareService.getKnownIssues(this.softwareName).subscribe({
      next: known => {
        if (known.appIssue || known.bugs.length || known.fixes.length) {
          this.knownIssues.set(known);
        }
      },
      // 404 and 503 mean the backend has nothing to offer (yet).
      error: (err: HttpErrorResponse) => {
        this.knownIssuesFailed.set(err.status !== 404 && err.status !== 503);
      }
    });
  }

  openScreenshot(event: MouseEvent, urls: string[], index: number) {
    // Let ctrl/cmd/middle-click keep the native open-in-new-tab behaviour.
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) { return; }
    event.preventDefault();
    this.dialog.open(ScreenshotLightboxComponent, {
      data: { urls, index },
      maxWidth: '95vw',
      panelClass: 'screenshot-lightbox-panel'
    });
  }

  ngOnInit() {
    this.softwareName = this.route.snapshot.paramMap.get('name') ?? '';
    this.categoryService.getCategories().subscribe({
      next: cats => {
        this.categoryNames.set(Object.fromEntries(cats.map(c => [c.id, c.name])));
        this.categoryIcons.set(Object.fromEntries(cats.filter(c => !!c.icon).map(c => [c.id, c.icon!])));
      },
      error: () => { /* keep showing ids */ }
    });
    this.softwareService.getSoftware(this.softwareName).subscribe({
      next: v => {
        this.software.set(v);
        this.loadKnownIssues();
      },
      error: () => {
        this.notFound.set(true);
      }
    });
  }
}
