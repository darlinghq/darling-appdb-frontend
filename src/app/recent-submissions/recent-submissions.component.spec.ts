import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, ParamMap, Router, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { MatSelect, MatSelectChange } from '@angular/material/select';
import { BehaviorSubject } from 'rxjs';

import { RecentSubmissionsComponent } from './recent-submissions.component';
import { StatusBadgeComponent } from '../status-badge/status-badge.component';
import { ScreenshotPlaceholderComponent } from '../screenshot-placeholder/screenshot-placeholder.component';
import { MaterialModule } from '../material.module';

describe('RecentSubmissionsComponent', () => {
  let fixture: ComponentFixture<RecentSubmissionsComponent>;
  let http: HttpTestingController;
  let queryParamMap: BehaviorSubject<ParamMap>;
  let route: object;

  beforeEach(() => {
    queryParamMap = new BehaviorSubject(convertToParamMap({}));
    route = { queryParamMap };

    TestBed.configureTestingModule({
      imports: [RouterTestingModule, MaterialModule],
      declarations: [RecentSubmissionsComponent, StatusBadgeComponent, ScreenshotPlaceholderComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: route }
      ]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('renders recent submissions from /api/recent', () => {
    fixture = TestBed.createComponent(RecentSubmissionsComponent);
    fixture.detectChanges();

    http.expectOne(r => r.url === '/api/recent').flush(
      [{ name: 'VLC', shortName: 'VLC', lastVersion: '3.0.24', status: 'gold', submittedAt: '2026-11-20T00:00:00Z' }],
      { headers: { 'X-Total-Count': '1' } }
    );
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.card-title')?.textContent).toContain('VLC');
    expect(el.querySelector('app-status-badge')).not.toBeNull();
  });

  it('requests the page, search text, status and architecture from the URL and binds the select value', async () => {
    queryParamMap.next(convertToParamMap({ q: 'vlc', status: 'gold', cpu: 'arm64', page: '2' }));
    fixture = TestBed.createComponent(RecentSubmissionsComponent);
    fixture.detectChanges();

    const req = http.expectOne(r => r.url === '/api/recent');
    expect(req.request.params.get('from')).toBe('24');
    expect(req.request.params.get('count')).toBe('24');
    expect(req.request.params.get('q')).toBe('vlc');
    expect(req.request.params.get('status')).toBe('gold');
    expect(req.request.params.get('cpu')).toBe('arm64');
    req.flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const values = el.querySelectorAll('.mat-mdc-select-value');
    expect(values[1]?.textContent?.trim()).toBe('arm64');

    queryParamMap.next(convertToParamMap({}));
    const next = http.expectOne(r => r.url === '/api/recent');
    expect(next.request.params.get('from')).toBe('0');
    expect(next.request.params.has('q')).toBe(false);
    expect(next.request.params.has('status')).toBe(false);
    expect(next.request.params.has('cpu')).toBe(false);
    next.flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.querySelectorAll('.mat-mdc-select-value')[1]?.textContent?.trim()).toBe('Any');
  });

  it('puts architecture filter changes in the URL and resets pagination', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(RecentSubmissionsComponent);
    fixture.detectChanges();
    http.expectOne(r => r.url === '/api/recent').flush([]);
    fixture.detectChanges();

    const archSelect = fixture.debugElement.queryAll(By.directive(MatSelect))[1].componentInstance as MatSelect;

    archSelect.selectionChange.emit(new MatSelectChange(archSelect, 'arm64'));
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({
      relativeTo: route,
      queryParams: { cpu: 'arm64', page: null },
      queryParamsHandling: 'merge'
    }));

    archSelect.selectionChange.emit(new MatSelectChange(archSelect, ''));
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({
      relativeTo: route,
      queryParams: { cpu: null, page: null },
      queryParamsHandling: 'merge'
    }));
  });
});
