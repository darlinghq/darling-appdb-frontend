import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { signal } from '@angular/core';

import { WishlistDetailComponent } from './wishlist-detail.component';
import { StarButtonComponent } from '../star-button/star-button.component';
import { StatusBadgeComponent } from '../status-badge/status-badge.component';
import { MaterialModule } from '../material.module';
import { AuthService } from '../auth.service';
import { WishlistService } from '../wishlist.service';

describe('WishlistDetailComponent', () => {
  let fixture: ComponentFixture<WishlistDetailComponent>;

  const entry = {
    slug: 'pearcalc',
    name: 'PearCalc',
    description: 'A calculator',
    votes: 4,
    links: { homepage: 'https://pearcalc.example.com', 'source-code': 'https://git.example.com/pear' },
    myVote: true
  };

  function setup(detail: ReturnType<typeof vi.fn>, slug = 'pearcalc') {
    TestBed.configureTestingModule({
      imports: [MaterialModule, RouterTestingModule],
      declarations: [WishlistDetailComponent, StarButtonComponent, StatusBadgeComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => slug } } } },
        { provide: WishlistService, useValue: { detail } },
        { provide: AuthService, useValue: { user: signal(null), waitUntilChecked: () => of(false) } }
      ]
    });
    fixture = TestBed.createComponent(WishlistDetailComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the entry and the history links', () => {
    const detail = vi.fn().mockReturnValue(of(entry));
    const el = setup(detail);

    expect(detail).toHaveBeenCalledWith('pearcalc');
    expect(el.querySelector('h1')?.textContent).toContain('PearCalc');
    expect(el.textContent).toContain('A calculator');
    expect(el.querySelector('mat-chip-set')).toBeNull();
    expect(el.querySelector('app-star-button')).not.toBeNull();
    const hrefs = Array.from(el.querySelectorAll('a')).map(a => a.getAttribute('href'));
    expect(hrefs).toContain('https://pearcalc.example.com');
    expect(hrefs).toContain('https://git.example.com/pear');
    const anchors = Array.from(el.querySelectorAll('.entry-links a')) as HTMLAnchorElement[];
    expect(anchors.map(a => a.textContent?.trim())).toEqual(['Homepage', 'Source code']);
    anchors.forEach(a => expect(a.getAttribute('rel')).toBe('noopener noreferrer'));
    expect(hrefs).toContain('https://github.com/darlinghq/darling-appdb-database/blob/master/data/wishlist/p/pe/pearcalc/index.json');
    expect(hrefs).toContain('https://github.com/darlinghq/darling-appdb-database/commits/master/data/wishlist/p/pe/pearcalc');
  });

  it('uses _ as the second shard for a one-character slug', () => {
    const el = setup(vi.fn().mockReturnValue(of({ ...entry, slug: 'x', links: {} })), 'x');
    const hrefs = Array.from(el.querySelectorAll('a')).map(a => a.getAttribute('href'));
    expect(hrefs).toContain('https://github.com/darlinghq/darling-appdb-database/blob/master/data/wishlist/x/_/x/index.json');
  });

  it('unknown slug shows a not-found message', () => {
    const el = setup(vi.fn().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 }))), 'nope');
    expect(el.textContent).toContain('not found');
    expect(el.querySelector('app-star-button')).toBeNull();
  });

  it('other errors show a generic message', () => {
    const el = setup(vi.fn().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 }))));
    expect(el.textContent).toContain('Could not load');
  });

  it('shows View in AppDB with the status when softwareShortName is set', () => {
    const el = setup(vi.fn().mockReturnValue(of({ ...entry, softwareShortName: 'pearcalc', softwareStatus: 'gold' })));
    expect(el.textContent).toContain('View in AppDB');
    expect(el.textContent).not.toContain('Submit to AppDB');
    expect(el.querySelector('app-status-badge')).not.toBeNull();
    expect(el.textContent).toContain('This app is in AppDB now. Votes are kept and shown on its page.');
  });

  it('links Submit to AppDB with the name and product link otherwise', () => {
    const el = setup(vi.fn().mockReturnValue(of({ ...entry, links: { product: 'https://pear.example' } })));
    const submit = Array.from(el.querySelectorAll('a')).find(a => a.textContent?.includes('Submit to AppDB'))!;
    expect(el.textContent).not.toContain('This app is in AppDB now');
    expect(submit.getAttribute('href')).toBe('/submit/software?name=PearCalc&productLink=https:%2F%2Fpear.example');
  });
});
