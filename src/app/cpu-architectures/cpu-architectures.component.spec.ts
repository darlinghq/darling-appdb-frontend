import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { CpuArchitecturesComponent, CPU_ARCHITECTURE_INFO } from './cpu-architectures.component';
import { CPU_ARCHITECTURES } from '../category.service';
import { MaterialModule } from '../material.module';

describe('CpuArchitecturesComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({
    imports: [RouterTestingModule, MaterialModule],
    declarations: [CpuArchitecturesComponent]
  }));

  it('explains every selectable architecture, including ppc and 68k/ppc (Classic)', () => {
    expect(CPU_ARCHITECTURE_INFO.map(a => a.arch)).toEqual(CPU_ARCHITECTURES);
    expect(CPU_ARCHITECTURES).toContain('ppc');
    expect(CPU_ARCHITECTURES).toContain('68k/ppc');
    expect(CPU_ARCHITECTURE_INFO.find(a => a.arch === '68k/ppc')?.name).toContain('Classic');
  });

  it('says that only well-behaved Apple IIgs apps are expected to work', () => {
    const iigs = CPU_ARCHITECTURE_INFO.find(a => a.arch === '65c816');
    expect(iigs?.name).toContain('Apple IIgs');
    expect(iigs?.darling).toContain('Only well-behaved apps');
    expect(iigs?.darling).toContain('take over the whole machine');
  });

  it('renders one anchor-able row per architecture', () => {
    const fixture = TestBed.createComponent(CpuArchitecturesComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    for (const a of CPU_ARCHITECTURES) {
      expect(el.querySelector('[id="' + a + '"]')).toBeTruthy();
    }
  });

  it('shows a distinct icon for each architecture', () => {
    const fixture = TestBed.createComponent(CpuArchitecturesComponent);
    fixture.detectChanges();
    const icons = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.archs li img'), i => i.getAttribute('src'));
    expect(icons).toEqual(CPU_ARCHITECTURE_INFO.map(a => a.icon));
    expect(new Set(icons).size).toBe(CPU_ARCHITECTURES.length);
  });
});
