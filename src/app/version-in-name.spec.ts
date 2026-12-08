import { findVersionInName } from './version-in-name';

describe('findVersionInName', () => {
  it('finds dotted version numbers', () => {
    expect(findVersionInName('Xcode 15.2')).toBe('15.2');
    expect(findVersionInName('Foo 10.15.7 Pro')).toBe('10.15.7');
    expect(findVersionInName('Bar 1.0b')).toBe('1.0b');
  });

  it('finds v-prefixed and spelled-out versions', () => {
    expect(findVersionInName('Blender v2')).toBe('v2');
    expect(findVersionInName('Tool Version 3.1')).toBe('Version 3.1');
    expect(findVersionInName('App ver. 4')).toBe('ver. 4');
  });

  it('finds a bare number ending the name', () => {
    expect(findVersionInName('Photoshop 7')).toBe('7');
    expect(findVersionInName('Microsoft Office 2019')).toBe('2019');
    expect(findVersionInName('Live 11  ')).toBe('11');
  });

  it('ignores names without a version', () => {
    for (const name of ['TextEdit', 'Cinema 4D', 'Left 4 Dead', '1Password', 'Node.js', 'Final Cut Pro X', 'iMovie', 'x2.1', '', null, undefined]) {
      expect(findVersionInName(name), String(name)).toBeNull();
    }
  });
});
