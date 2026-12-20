import { HttpErrorResponse } from '@angular/common/http';

/**
 * Why a hiscore lookup failed, as far as the API's response allows. The API answers 404 both when the
 * hiscores have no such player and when the hiscores could not be reached, so those two cannot be told
 * apart here; a missing response, a rate limit and server errors can.
 */
export type LookupErrorKind = 'not-found' | 'offline' | 'rate-limited' | 'unavailable';

export function classifyLookupError(error: unknown): LookupErrorKind {
  const status = error instanceof HttpErrorResponse ? error.status : -1;
  if (status === 404) return 'not-found';
  if (status === 0) return 'offline';
  if (status === 429) return 'rate-limited';
  return 'unavailable';
}

/** The text shown for a failed lookup of `name`. */
export function lookupErrorMessage(kind: LookupErrorKind, name: string): string {
  switch (kind) {
    case 'not-found':
      return `No player called "${name}" was found. Check the spelling; if it is right, the hiscores may be unreachable at the moment, so try again shortly.`;
    case 'offline':
      return 'The lookup could not reach the server. Check your connection and try again.';
    case 'rate-limited':
      return 'Too many lookups in a short time. Wait a moment and try again.';
    default:
      return 'The lookup service had a problem. Try again in a moment.';
  }
}
