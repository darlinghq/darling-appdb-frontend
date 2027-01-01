import { Component, ChangeDetectionStrategy } from '@angular/core';

export interface CpuArchitectureInfo {
  /** Value stored in the database (see CPU_ARCHITECTURES); also the page anchor. */
  arch: string;
  /** Icon of a computer from the era of the architecture. */
  icon: string;
  /** Full name of the architecture. */
  name: string;
  /** Other names the architecture goes by (Mach-O / `lipo` / `file` output). */
  aliases: string[];
  /** The computers and OS releases that used it. */
  history: string;
  /** What it means for running the app under Darling. */
  darling: string;
}

/**
 * Every CPU architecture an app in the database may be built for. Keys must match
 * CPU_ARCHITECTURES, in the same order.
 */
export const CPU_ARCHITECTURE_INFO: CpuArchitectureInfo[] = [
  {
    arch: 'x86-64',
    icon: 'assets/img/cpu/x86-64.svg',
    name: '64-bit Intel',
    aliases: ['x86_64', 'x86_64h', 'amd64'],
    history: 'Used by Intel Macs from 2006 until the switch to Apple silicon. Since macOS 10.15 Catalina, this is the only architecture Intel Macs can run.',
    darling: 'The native architecture of Darling on x86-64 hosts. On ARM hosts, Darling runs x86-64 code through PEX. Most reports are for x86-64 apps.'
  },
  {
    arch: 'i386',
    icon: 'assets/img/cpu/i386.svg',
    name: '32-bit Intel',
    aliases: ['i386', 'x86', 'IA-32'],
    history: 'Used by the first Intel Macs (2006) and by many apps up to macOS 10.14 Mojave, the last release that runs 32-bit apps.',
    darling: 'Supported. On ARM hosts, Darling runs i386 code through PEX. On x86-64 hosts, Darling needs vm.mmap_min_addr set to 4096 or lower to run 32-bit apps (sudo sysctl vm.mmap_min_addr=4096).'
  },
  {
    arch: 'arm64',
    icon: 'assets/img/cpu/arm64.svg',
    name: 'Apple silicon (64-bit ARM)',
    aliases: ['arm64', 'arm64e', 'AArch64'],
    history: 'Used by Apple silicon Macs (M1 and later) since 2020, starting with macOS 11 Big Sur.',
    darling: 'Supported. Native on ARM hosts with an ARMv8.0 or later CPU (Raspberry Pi 3 and later). Instructions from later ARM versions that the host CPU lacks are emulated automatically. On x86-64 hosts, Darling runs arm64 code through its bundled Dynarmic recompiler.'
  },
  {
    arch: 'ppc',
    icon: 'assets/img/cpu/ppc.svg',
    name: 'PowerPC',
    aliases: ['ppc', 'ppc7400', 'ppc64'],
    history: 'Used by Macs before the switch to Intel in 2006, up to Mac OS X 10.5 Leopard. Intel Macs ran PowerPC apps through Rosetta until Mac OS X 10.6 Snow Leopard.',
    darling: 'Supported. Darling runs PowerPC code through its bundled Dolphin JIT.'
  },
  {
    arch: '68k/ppc',
    icon: 'assets/img/cpu/68k-ppc.svg',
    name: 'Classic (System 1 – Mac OS 9)',
    aliases: ['68k', 'm68k', 'Motorola 68000', 'Classic', 'CFM', 'PEF'],
    history: 'Apps for the classic Mac OS, from System 1 (1984) to Mac OS 9 (1999–2001), built for Motorola 68k or PowerPC CPUs. Mac OS X ran them only inside the Classic environment, on PowerPC Macs up to Mac OS X 10.4 Tiger.',
    darling: 'Supported. Darling runs PowerPC classic apps through its bundled Dolphin JIT and 68k apps through its own custom JIT or its bundled Moira interpreter.'
  },
  {
    arch: '65c816',
    icon: 'assets/img/cpu/65c816.svg',
    name: 'Apple IIgs (WDC 65C816)',
    aliases: ['65C816', '65816', 'W65C816S', 'Apple IIGS', 'GS/OS'],
    history: 'Used by the Apple IIgs (1986–1992), the 16-bit member of the Apple II family. It was never used in a Mac, but the IIgs Toolbox offers APIs close to those of the Macintosh Toolbox, such as QuickDraw II and the Window, Menu and Control Managers.',
    darling: 'Darling runs 65C816 code through an interpreter. Only well-behaved apps, which go through the IIgs system software and Toolbox, are expected to work, thanks to how close those APIs are to the Macintosh ones. Apps that take over the whole machine, as many games do, are not expected to work.'
  },
];

@Component({
  selector: 'app-cpu-architectures',
  templateUrl: './cpu-architectures.component.html',
  styleUrls: ['./cpu-architectures.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false
})
export class CpuArchitecturesComponent {
  readonly architectures = CPU_ARCHITECTURE_INFO;
}
