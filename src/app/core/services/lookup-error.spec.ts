import { HttpErrorResponse } from '@angular/common/http';
import { classifyLookupError, lookupErrorMessage } from './lookup-error';

const failure = (status: number) => new HttpErrorResponse({ status });

describe('classifyLookupError', () => {
  it('tells apart not found, no connection, rate limiting and server errors', () => {
    expect(classifyLookupError(failure(404))).toBe('not-found');
    expect(classifyLookupError(failure(0))).toBe('offline');
    expect(classifyLookupError(failure(429))).toBe('rate-limited');
    expect(classifyLookupError(failure(500))).toBe('unavailable');
    expect(classifyLookupError(failure(502))).toBe('unavailable');
    expect(classifyLookupError(new Error('boom'))).toBe('unavailable');
  });

  it('words each kind differently and names the player only for not found', () => {
    const kinds = ['not-found', 'offline', 'rate-limited', 'unavailable'] as const;
    const messages = kinds.map((kind) => lookupErrorMessage(kind, 'Zezima'));
    expect(new Set(messages).size).toBe(4);
    expect(messages[0]).toContain('"Zezima"');
    expect(messages.slice(1).join(' ')).not.toContain('Zezima');
  });
});
