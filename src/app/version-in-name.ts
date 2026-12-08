/**
 * Finds text in a software name that looks like a version number, so the form
 * can ask whether it really belongs there. Only a hint: some products carry a
 * number in their name, so this never blocks a submission.
 */
const VERSION_PATTERNS: RegExp[] = [
  // "v2", "v 2.1", "version 3", "ver. 4"
  /\b(?:v|ver\.?|version)\s*\d+(?:\.\d+)*[a-z]?\b/i,
  // "2.1", "10.15.7", "1.0b": dotted numbers not glued to a letter in front
  /(?<![\w.])\d+(?:\.\d+)+[a-z]?\b/i,
  // A bare number ending the name: "Photoshop 7", "Live 11"
  /(?<=\s)\d+$/,
];

/** The version-like part of the name, or null when there is none. */
export function findVersionInName(name: string | null | undefined): string | null {
  const value = String(name ?? '').trim();
  for (const pattern of VERSION_PATTERNS) {
    const match = pattern.exec(value);
    if (match) {
      return match[0];
    }
  }
  return null;
}
