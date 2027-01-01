import { AbstractControl, ValidationErrors } from '@angular/forms';

/**
 * True when value (trimmed) is an http(s) URL with a host name, as the
 * database's PR check (validate_pr.py, urlsplit) requires: "www.apple.com"
 * has no scheme and is rejected there, so it must not be submitted.
 *
 * The explicit "://" matters: the browser's URL parser accepts
 * "https:www.apple.com" and "http:/x.example", but urlsplit finds no host in
 * them.
 */
export function isHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return false;
  }
  try {
    const url = new URL(trimmed);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname !== '';
  } catch {
    return false;
  }
}

/** The URL when it points at github.com over https, else null. */
export function githubUrl(url: string | undefined): string | null {
  return url && url.startsWith('https://github.com/') ? url : null;
}

/** Form validator: { badUrl: true } unless the value is empty or an http(s) URL (see isHttpUrl). */
export function httpUrlValidator(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '');
  if (value.trim() === '') {
    return null; // left to the required validator
  }
  return isHttpUrl(value) ? null : { badUrl: true };
}
